const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ error: "Method not allowed." });
    }

    const apiKey = globalThis.process?.env?.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(503).json({ error: "Gemini is not configured on the server." });
    }

    const { userQuery, systemPrompt = "" } = req.body || {};
    if (typeof userQuery !== "string" || !userQuery.trim() || userQuery.length > 20000) {
        return res.status(400).json({ error: "A valid query is required." });
    }
    if (typeof systemPrompt !== "string" || systemPrompt.length > 10000) {
        return res.status(400).json({ error: "The system prompt is invalid." });
    }

    const payload = {
        contents: [{ parts: [{ text: userQuery }] }],
        ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    };

    try {
        const response = await fetch(GEMINI_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(8000),
        });

        if (!response.ok) {
            console.error("Gemini request failed with status:", response.status);
            return res.status(502).json({ error: "Gemini request failed." });
        }

        const result = await response.json();
        const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text !== "string" || !text.trim()) {
            return res.status(502).json({ error: "Gemini returned no response." });
        }

        return res.status(200).json({ text: text.trim() });
    } catch (error) {
        console.error("Gemini backend error:", error);
        if (error?.name === "TimeoutError") {
            return res.status(504).json({ error: "Gemini request timed out. Please try again." });
        }
        return res.status(502).json({ error: "Unable to reach Gemini." });
    }
}