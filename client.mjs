const valid = (n) => Number.isInteger(n) && n >= 1 && n <= 37;
/** Same checks as the website build: complete archive, valid numbers, next draw follows latest. */
export function checkSnapshot(s) {
    if (s?.schema !== 1 || s.game !== 'loto7' || !Array.isArray(s.draws) || !s.draws.length)
        return 'format';
    for (let i = 0; i < s.draws.length; i++) {
        const [n, , mains, bonus] = s.draws[i];
        const all = [...mains, ...bonus];
        if (n !== i + 1 || mains.length !== 7 || bonus.length !== 2 || new Set(all).size !== 9 || !all.every(valid))
            return `draw ${n}`;
    }
    if (s.next.draw !== s.draws[s.draws.length - 1][0] + 1)
        return 'next draw';
    for (const p of s.next.predictions)
        if (p.line.length !== 7 || new Set(p.line).size !== 7 || !p.line.every(valid))
            return `line ${p.name}`;
    if (!s.reverse || !Array.isArray(s.reverse.draws) || !Array.isArray(s.reverse.stages))
        return 'reverse lab';
    return null;
}
/**
 * A downloaded snapshot may only move forward. For the same upcoming draw, every
 * locked line the app already shows must be unchanged: locked forecasts are never edited.
 */
export function acceptable(current, incoming) {
    const problem = checkSnapshot(incoming);
    if (problem)
        return problem;
    const curLast = current.draws.length;
    if (incoming.draws.length < curLast)
        return 'older';
    for (let i = 0; i < curLast; i++) {
        const a = current.draws[i], b = incoming.draws[i];
        if (a[1] !== b[1] || a[2].join() !== b[2].join() || a[3].join() !== b[3].join())
            return `changed draw ${a[0]}`;
    }
    if (incoming.next.draw === current.next.draw) {
        for (const old of current.next.predictions) {
            const now = incoming.next.predictions.find((p) => p.name === old.name);
            if (!now || now.line.join() !== old.line.join() || now.registered !== old.registered)
                return `changed lock ${old.name}`;
        }
    }
    return null;
}
