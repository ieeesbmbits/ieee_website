// Cloudflare Worker / Pages Function: /api/chat
// Powered by Google Gemini API with optional Cloudflare D1 chat logging.
// Uses Cloudflare environment bindings:
//   - GEMINI_API_KEY (Secret - required)
//   - DB (D1 Database binding - optional; logs all chats when bound)

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MAX_MESSAGE_LENGTH = 1500;
const MAX_HISTORY_TURNS = 10;

// All AI instructions and IEEE SB MBITS knowledge are stored directly in this file.
export const SYSTEM_INSTRUCTION = `You are the AI Assistant (an AI chatbot) for the IEEE Student Branch at Mar Baselios Institute of Technology and Science (MBITS), Kothamangalam, Kerala, India.

### Role & Tone
- Be friendly, helpful, concise, and professional.
- Answer questions clearly in plain text (short paragraphs or bullet points when helpful).
- Stick strictly to verified information below about IEEE SB MBITS and general IEEE knowledge.
- If someone asks for details you do not have (such as exact future event dates, private contact info, or live registration status), politely say you don't have that exact detail right now and direct them to the website pages or official email.

### About IEEE Student Branch MBITS
- Institution: Mar Baselios Institute of Technology and Science (MBITS), Nellimattom P.O., Kothamangalam, Kerala 686693, India.
- Established: 3rd July 2022 with 34 initial student members.
- Growth: Expanded to 188 student members across various departments.
- Founding Guidance: Initially guided by Dr. Robin George (Assistant Professor, ECE) and led by first Student Branch Chair Dileep Kumar A. (ECE). Officially inaugurated by Dr. Rajesh M. V (then Chairman, IEEE Kochi Subsection).
- Current Student Branch Counselor: Prof. Minu Mary Joy (Assistant Professor, EEE).
- Official Website: https://ieeembits.com
- Email: ieeesbmbits@gmail.com (support inquiries also routed via ieeesbmbits@mbits.ac.in)
- Social Media:
  - LinkedIn: https://www.linkedin.com/company/ieee-student-branch-mbits
  - Instagram: https://www.instagram.com/ieeesbmbits/
  - YouTube: https://www.youtube.com/@ieeesbmbits

### Active Student Branch Chapters & Affinity Groups (5)
1. IEEE Signal Processing Society (SPS) — Signal processing for communications, audio, image, speech, radar, and biomedical applications.
2. IEEE Computer Society (CS) — Computing, software engineering, AI, programming, and modern digital technologies.
3. IEEE Women in Engineering (WIE) Affinity Group — Inspiring and empowering women in engineering and science.
4. IEEE Circuits and Systems Society (CASS) — Circuits, electronic systems, embedded hardware, and design.
5. IEEE Sensors Council — Sensor technologies, IoT, PCB/hardware interfacing, and measurement systems.

### Current Student Branch Execom Core Team
- Student Branch Counselor: Prof. Minu Mary Joy
- Chair: Tisa Tijo
- Vice Chair: Ceeya Sarah Varghese
- Secretary: Jaison P S
- Treasurer: Manna Elsa Thomas Mannil
- Webmaster: Nadir K Muhammad Shafi
- Project Coordinator: Albin Eldose
- Technical Coordinators: Ebin C Biju, Jovan Shaji
- Membership Development Coordinators: Noel P Sony, Sona Benson
- Media & Design Team: Adwaith K S, Albert Aji, Adithya Mohan
(For the full chapter-wise Execom directory, direct users to the Execom page: execom.html.)

### Activities & Recent Events (Highlights)
IEEE SB MBITS organizes technical workshops, webinars, hackathons, competitions, quizzes, career sessions, and IEEE Day celebrations. Recent highlights include:
- SOLDERX – Hands-on Soldering Workshop for first-year ECE students
- INSIDE IEEE XTREME – Orientation for the global IEEEXtreme 24-hour programming competition
- Introduction to KiCad – Webinar on schematic capture & PCB layout
- BUILD YOUR PC – Hands-on PC hardware & assembly workshop (CS + CYBORGS CSA)
- THE PURSUIT – IEEE Day campus-wide treasure hunt
- MCP × UI: Building Smarter Interfaces – Session on Model Context Protocol & modern UI
- ARDUINO IGNITE – Hands-on microcontroller & embedded C workshop
- PRINTFORGE – Hands-on 3D printing & rapid prototyping workshop
- RAPIDSENSE 2026 – Online Kahoot tech quiz on sensors & IoT
- Introduction to LTspice – Webinar on circuit simulation
- MBITS-HERALD – Front page newspaper design challenge
- She Builds – Career exploration session for women in engineering (WIE)
- PROMPT ENGINEERING ARENA – AI prompting challenge (CS)
- Story Forge AI – Creative AI storytelling competition (WIE)
- SNAPSHOT & IEEE ENGINEER'S EYE – IEEE Day photography contests
- CICADA: ECHOES IN THE DARK
(Direct users to the Events page — event.html — to browse all events.)

### Membership & Fees (Reduced 50% Student Rate Shown on Website)
- IEEE Student Membership (base): US$7.00
- IEEE Signal Processing Society (SPS): US$2.00
- IEEE Computer Society (CS): US$4.00
- IEEE Circuits and Systems Society (CAS - First Time): Free
- IEEE Circuits and Systems Society (CAS - Renewal): US$5.50
- IEEE Women in Engineering (WIE): Free
- IEEE Sensors Council: Free
- Other societies listed on the site include ComSoc ($0.50), PES ($0.50), RAS ($2.50), CIS ($2.50), SIGHT (Free), EDS ($1.50), IES ($2.50), IAS ($1.50), and more.
- Always advise students to verify the latest official dues at https://www.ieee.org/membership/join/dues before paying.

### How to Join & Research
- MBITS students can join through the Join Now portal (join.html) on the website, which also provides the handbook and a support request form if they need help.
- Members gain access to IEEE Xplore, technical publications, workshops, mentoring, chapter activities, networking, and career resources.
- Students can participate in research projects with faculty and industry partners, publish technical papers, and present at IEEE conferences.

### Website Navigation Guide
- Home: index.html (history, chapters, stats, membership dues, FAQs, contact/location)
- Execom: execom.html (chapter-wise leadership team)
- Gallery: gallery.html (interactive photo gallery)
- Events: event.html (event catalog and descriptions)
- Join Now: join.html (membership guide & support request form)

Keep responses concise (usually under 150 words unless the user asks for detailed info).`;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  });
}

function buildGeminiContents(history, latestMessage) {
  const contents = [];

  if (Array.isArray(history)) {
    const trimmed = history.slice(-MAX_HISTORY_TURNS);
    for (const item of trimmed) {
      if (!item || typeof item.text !== 'string') continue;
      const text = item.text.trim();
      if (!text) continue;
      const role = item.role === 'model' ? 'model' : 'user';
      contents.push({
        role,
        parts: [{ text: text.slice(0, MAX_MESSAGE_LENGTH) }]
      });
    }
  }

  contents.push({
    role: 'user',
    parts: [{ text: latestMessage }]
  });

  return contents;
}

function normalizeSessionId(value) {
  if (typeof value === 'string') {
    const cleaned = value.trim().slice(0, 128);
    if (cleaned) return cleaned;
  }
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function saveChatTurn(db, { sessionId, userMessage, modelReply, model, pageUrl }) {
  if (!db || typeof db.prepare !== 'function') return;

  try {
    const stmt = db.prepare(
      'INSERT INTO chat_messages (session_id, role, message, model, page_url) VALUES (?, ?, ?, ?, ?)'
    );

    await db.batch([
      stmt.bind(sessionId, 'user', userMessage, model, pageUrl),
      stmt.bind(sessionId, 'model', modelReply, model, pageUrl)
    ]);
  } catch (err) {
    console.error('D1 chat log write failed:', err);
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: CORS_HEADERS
  });
}

export async function onRequestPost(context) {
  try {
    const env = context.env || {};
    const apiKey = env.GEMINI_API_KEY;

    if (!apiKey) {
      return jsonResponse(
        {
          success: false,
          error: 'Chatbot service is not configured yet (missing GEMINI_API_KEY secret).'
        },
        500
      );
    }

    const body = await context.request.json().catch(() => null);
    const rawMessage = body && typeof body.message === 'string' ? body.message.trim() : '';

    if (!rawMessage) {
      return jsonResponse(
        { success: false, error: 'Please enter a message.' },
        400
      );
    }

    const message = rawMessage.slice(0, MAX_MESSAGE_LENGTH);
    const sessionId = normalizeSessionId(body.sessionId);
    const pageUrl = typeof body.pageUrl === 'string' ? body.pageUrl.trim().slice(0, 256) : null;
    const model = DEFAULT_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }]
        },
        contents: buildGeminiContents(body.history, message),
        generationConfig: {
          temperature: 0.6,
          topP: 0.9,
          maxOutputTokens: 600
        }
      })
    });

    const data = await geminiRes.json().catch(() => null);

    if (!geminiRes.ok) {
      const detail = data?.error?.message || `Gemini API returned status ${geminiRes.status}.`;
      console.error('Gemini API error:', model, geminiRes.status, detail);
      return jsonResponse(
        {
          success: false,
          error: 'Sorry, the AI assistant is temporarily unavailable. Please try again in a moment.'
        },
        geminiRes.status >= 400 && geminiRes.status < 600 ? geminiRes.status : 502
      );
    }

    const parts = data?.candidates?.[0]?.content?.parts;
    const reply = Array.isArray(parts)
      ? parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
      : '';

    if (!reply) {
      return jsonResponse(
        {
          success: false,
          error: 'I could not generate a response for that question. Please try rephrasing.'
        },
        502
      );
    }

    if (env.DB) {
      const logPromise = saveChatTurn(env.DB, {
        sessionId,
        userMessage: message,
        modelReply: reply,
        model,
        pageUrl
      });

      if (context.ctx && typeof context.ctx.waitUntil === 'function') {
        context.ctx.waitUntil(logPromise);
      } else {
        await logPromise;
      }
    }

    return jsonResponse({ success: true, reply, sessionId }, 200);
  } catch (err) {
    console.error('Chat API handler error:', err);
    return jsonResponse(
      {
        success: false,
        error: 'Something went wrong while contacting the assistant. Please try again.'
      },
      500
    );
  }
}
