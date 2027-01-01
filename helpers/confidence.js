// Pewnosc decyzji is_service_call (0-1) z logprobs: P(wybrana) / (P(true) + P(false)).
// null, gdy upstream nie zwrocil logprobs lub nie znaleziono tokenu decyzji.
export function serviceCallConfidence(completion) {
    const tokens = completion?.choices?.[0]?.logprobs?.content ?? [];
    let text = "";
    for (const t of tokens) {
        const chosen = t.token.trim();
        if ((chosen === "true" || chosen === "false") && /"is_service_call"\s*:\s*$/.test(text)) {
            const p = { true: 0, false: 0 };
            for (const c of t.top_logprobs ?? []) {
                const key = c.token.trim();
                if (key === "true" || key === "false") p[key] += Math.exp(c.logprob);
            }
            const sum = p.true + p.false;
            return sum > 0 ? Number((p[chosen] / sum).toFixed(4)) : null;
        }
        text += t.token;
    }
    return null;
}
