import { Router } from 'express';
import { z } from "zod";
import { UPSTREAM_URL, MODEL_NAME, TIMEOUT_MS } from '../helpers/settings.js'
import { verifiedName, verifiedPhone } from '../helpers/contact.js'
import { serviceCallConfidence } from '../helpers/confidence.js'
import { queue } from '../services/model.service.js'
export const modelsRouter = Router();


const InputSchema = z.object({
    subject: z.string().max(400).default(""),
    text: z.string().min(1).max(8000),
    rules: z.string().max(1000).optional(),
});
const OutputSchema = z.object({
    is_service_call: z.boolean(),
    priority: z.enum(["none", "low", "medium", "high", "critical"]),
    reason: z.string().transform((s) => s.slice(0, 300)), // za dlugie uzasadnienie przycinamy, nie odrzucamy
    contact_name: z.string().nullable().catch(null),
    contact_phone: z.string().nullable().catch(null),
});


modelsRouter.post("/api/service-call", async (req, res) => {
    const parsed = InputSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "Invalid payload" });
    }

    const { subject, text, rules } = parsed.data;

    const systemPrompt = [
        "Klasyfikujesz e-maile ze skrzynki serwisowej. Zdecyduj, czy wiadomość wymaga utworzenia zlecenia serwisowego.",
        "is_service_call=true: nadawca zgłasza usterkę, awarię, alarm lub nieprawidłowe działanie urządzenia, które NIE zostało jeszcze naprawione. Także prośba o przegląd, konserwację lub serwis okresowy, nawet gdy urządzenie działa poprawnie. Także drobne usterki, bardzo krótkie wiadomości, automatyczne alarmy i ponaglenia, w dowolnym języku.",
        "is_service_call=false: reklama, oferta, faktura, szkolenie, autoodpowiedź, podziękowanie lub informacja, że usterkę już usunięto albo przegląd już wykonano.",
        "priority: critical = zagrożenie dla ludzi lub towaru, przekroczony czas reakcji; high = urządzenie nie działa lub stoi; medium = działa nieprawidłowo; low = drobna usterka, planowany przegląd, niepilne; none = tylko gdy is_service_call=false.",
        "contact_name: imię i nazwisko osoby zgłaszającej (np. po 'Osoba zlecająca', 'Zgłasza' lub z podpisu), nie serwisanta ani innej wspomnianej osoby. Brak = null.",
        "contact_phone: numer telefonu osoby zgłaszającej; jeśli go nie podano, numer telefonu sklepu; jeśli i tego brak, numer kierownika. Przepisz dokładnie. Nie podawaj faksu, NIP, numeru zgłoszenia ani telefonu serwisanta. Brak = null.",
        rules ? `Dodatkowe kryteria (mają pierwszeństwo): ${rules}` : "",
        "Zwróć WYŁĄCZNIE poprawny JSON bez markdownu, pola w tej kolejności:",
        '{"reason":"jedno krótkie zdanie, maks. 15 słów","is_service_call":boolean,"priority":"none|low|medium|high|critical","contact_name":string|null,"contact_phone":string|null}',
        "Przykłady:",
        'Winda się zacięła między piętrami -> {"reason":"Winda jest zablokowana","is_service_call":true,"priority":"high","contact_name":null,"contact_phone":null}',
        'Klamka w szafie trochę się rusza. Ewa Lis, tel. 600 100 200 -> {"reason":"Drobna usterka klamki","is_service_call":true,"priority":"low","contact_name":"Ewa Lis","contact_phone":"600 100 200"}',
        'Proszę umówić coroczną konserwację windy -> {"reason":"Prośba o konserwację windy","is_service_call":true,"priority":"low","contact_name":null,"contact_phone":null}',
        'Oferta na nowe wózki widłowe -> {"reason":"Oferta handlowa","is_service_call":false,"priority":"none","contact_name":null,"contact_phone":null}',
    ]
        .filter(Boolean)
        .join("\n");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
        const completion = await queue.enqueue(async () => {
            const r = await fetch(`${UPSTREAM_URL}/v1/chat/completions`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                    model: MODEL_NAME,
                    temperature: 0,
                    max_tokens: 400, // zapas, zeby JSON nie zostal uciety w polowie
                    response_format: { type: "json_object" },
                    logprobs: true, // potrzebne do ai_confidence
                    top_logprobs: 10,
                    // Qwen3+ domyslnie "mysli" i zuzywa caly max_tokens przed JSON-em; starsze modele to ignoruja
                    chat_template_kwargs: { enable_thinking: false },
                    messages: [
                        { role: "system", content: systemPrompt },
                        { role: "user", content: `TEMAT: ${subject}\nTRESC:\n${text}` },
                    ],
                }),
            });
            if (!r.ok) throw new Error(`Upstream HTTP ${r.status}`);
            return r.json();
        });

        const raw = completion?.choices?.[0]?.message?.content ?? "";
        let json;
        try {
            json = JSON.parse(raw);
        } catch {
            return res.status(422).json({ error: "Invalid model JSON", raw });
        }
        const out = OutputSchema.safeParse(json);
        if (!out.success) {
            return res.status(422).json({ error: "Invalid model JSON", raw });
        }

        // Spójność logiczna: brak zgłoszenia = brak priorytetu
        const source = `${subject}\n${text}`;
        const result = {
            ...out.data,
            priority: out.data.is_service_call ? out.data.priority : "none",
            contact_name: verifiedName(out.data.contact_name, source),
            contact_phone: verifiedPhone(out.data.contact_phone, source),
            ai_confidence: serviceCallConfidence(completion),
        };

        res.json(result);
    } catch (err) {
        res.status(502).json({ error: err instanceof Error ? err.message : "Gateway error" });
    } finally {
        clearTimeout(timer);
    }
})


// Czy model (upstream) odpowiada; samo /health mowi tylko, ze gateway zyje
modelsRouter.get("/health/upstream", async (_req, res) => {
    try {
        const r = await fetch(`${UPSTREAM_URL}/health`, { signal: AbortSignal.timeout(2000) });
        res.status(r.ok ? 200 : 503).json({ status: r.ok ? "ok" : "degraded" });
    } catch {
        res.status(503).json({ status: "upstream_unreachable" });
    }
});

// Minimalny endpoint OpenAI-compatible (gdybyś chciał go użyć jako klienta)
modelsRouter.get("/v1/models", (_req, res) => {
    res.json({ object: "list", data: [{ id: MODEL_NAME, object: "model" }] });
});

