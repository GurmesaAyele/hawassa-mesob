/**
 * Intelligent VIP Application Reference Normalization & Search Utilities
 *
 * Examples recognized identically:
 * - VIP-250880-1FA9
 * - vip-250880-1fa9
 * - VIP2508801FA9
 * - vip2508801fa9
 * - 2508801FA9
 * - 2508801 (partial prefix/substring match with ambiguity handling)
 */

/**
 * Strips whitespace, hyphens, underscores, slashes, and punctuation; uppercases input.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeReferenceInput(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * Removes leading "VIP" prefix if present.
 * @param {string} normalized
 * @returns {string}
 */
export function stripVipPrefix(normalized) {
  if (!normalized) return "";
  return normalized.startsWith("VIP") ? normalized.slice(3) : normalized;
}

/**
 * Ensures leading "VIP" prefix is present when searching without it.
 * @param {string} normalized
 * @returns {string}
 */
export function ensureVipPrefix(normalized) {
  if (!normalized) return "";
  return normalized.startsWith("VIP") ? normalized : `VIP${normalized}`;
}

/**
 * Builds common canonical candidates for exact indexed lookup.
 * e.g. "2508801FA9" -> ["2508801FA9", "VIP2508801FA9", "VIP-250880-1FA9"]
 * @param {string} raw
 * @returns {string[]}
 */
export function buildCanonicalReferenceCandidates(raw) {
  if (typeof raw !== "string" || !raw.trim()) return [];
  const trimmed = raw.trim();
  const norm = normalizeReferenceInput(trimmed);
  const core = stripVipPrefix(norm);
  const withPrefix = ensureVipPrefix(norm);

  const candidates = new Set([trimmed, trimmed.toUpperCase(), norm, core, withPrefix]);

  // Reconstruct standard MESOB pattern VIP-XXXXXX-XXXX if core has >= 8 chars
  if (core.length >= 10) {
    // Pattern 1: 6-char timestamp + remainder (e.g. VIP-250880-1FA9)
    candidates.add(`VIP-${core.slice(0, 6)}-${core.slice(6)}`);
    // Pattern 2: remainder before last 4 hex chars (e.g. VIP-845123-A4B2)
    candidates.add(`VIP-${core.slice(0, -4)}-${core.slice(-4)}`);
  }

  return Array.from(candidates).filter(Boolean);
}

/**
 * Checks whether a stored ticketCode matches a user search input
 * in exact or partial (case- and hyphen-insensitive) mode.
 *
 * @param {string} storedTicketCode
 * @param {string} rawQuery
 * @returns {{ matched: boolean, exact: boolean, score: number }}
 */
export function matchTicketReference(storedTicketCode, rawQuery) {
  const storedNorm = normalizeReferenceInput(storedTicketCode);
  const queryNorm = normalizeReferenceInput(rawQuery);
  if (!storedNorm || !queryNorm) {
    return { matched: false, exact: false, score: 0 };
  }

  const storedCore = stripVipPrefix(storedNorm);
  const queryCore = stripVipPrefix(queryNorm);

  if (storedNorm === queryNorm || (queryCore && storedCore === queryCore)) {
    return { matched: true, exact: true, score: 100 };
  }

  if (queryCore.length >= 4) {
    if (storedCore.startsWith(queryCore) || storedNorm.startsWith(queryNorm)) {
      return { matched: true, exact: false, score: 75 };
    }
    if (storedCore.includes(queryCore) || storedNorm.includes(queryNorm)) {
      return { matched: true, exact: false, score: 50 };
    }
  }

  return { matched: false, exact: false, score: 0 };
}

/**
 * Searches tickets using intelligent case-insensitive, hyphen-insensitive,
 * and VIP-prefix-aware matching.
 *
 * @param {object} prismaClient
 * @param {string} rawQuery
 * @param {object} [options]
 * @param {object} [options.include]
 * @param {object} [options.where]
 * @param {number} [options.minPartialLength=5]
 * @returns {Promise<{ exactMatch: object|null, matches: object[], ambiguous: boolean, normalizedQuery: string }>}
 */
export async function searchTicketsByReference(prismaClient, rawQuery, options = {}) {
  const { include, where = {}, minPartialLength = 5 } = options;
  const normalizedQuery = normalizeReferenceInput(rawQuery);
  const queryCore = stripVipPrefix(normalizedQuery);

  if (!normalizedQuery) {
    return { exactMatch: null, matches: [], ambiguous: false, normalizedQuery };
  }

  // 1. Fast indexed lookup for exact / reconstructed canonical codes or ID
  const candidates = buildCanonicalReferenceCandidates(rawQuery);
  const exactRow = await prismaClient.vip_tickets.findFirst({
    where: {
      AND: [
        where,
        {
          OR: [
            { id: rawQuery.trim() },
            ...candidates.map((code) => ({
              ticketCode: { equals: code, mode: "insensitive" },
            })),
          ],
        },
      ],
    },
    ...(include ? { include } : {}),
  });

  if (exactRow) {
    return {
      exactMatch: exactRow,
      matches: [exactRow],
      ambiguous: false,
      normalizedQuery,
    };
  }

  // 2. Fallback fuzzy/normalized search for missing hyphens or partial reference
  // Extract longest digit/alnum fragment (at least 4 chars) to prefilter in DB
  if (queryCore.length < Math.min(minPartialLength, 4)) {
    return { exactMatch: null, matches: [], ambiguous: false, normalizedQuery };
  }

  const fragment = queryCore.slice(0, 6);
  let candidateRows = [];
  try {
    candidateRows = await prismaClient.vip_tickets.findMany({
      where: {
        AND: [
          where,
          fragment
            ? {
                ticketCode: { contains: fragment, mode: "insensitive" },
              }
            : {},
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      ...(include ? { include } : {}),
    });
  } catch (err) {
    if (err?.message?.includes("DATABASE_URL")) {
      return { exactMatch: null, matches: [], ambiguous: false, normalizedQuery };
    }
    throw err;
  }

  // If fragment wasn't contiguous due to hyphen inside queryCore, fall back to bounded recent scan
  let rowsToScore = candidateRows;
  if (rowsToScore.length === 0 && queryCore.length >= 4) {
    const sub4 = queryCore.slice(0, 4);
    try {
      rowsToScore = await prismaClient.vip_tickets.findMany({
        where: {
          AND: [
            where,
            { ticketCode: { contains: sub4, mode: "insensitive" } },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        ...(include ? { include } : {}),
      });
    } catch (err) {
      if (err?.message?.includes("DATABASE_URL")) {
        return { exactMatch: null, matches: [], ambiguous: false, normalizedQuery };
      }
      throw err;
    }
  }

  const scored = rowsToScore
    .map((ticket) => ({
      ticket,
      match: matchTicketReference(ticket.ticketCode, rawQuery),
    }))
    .filter((entry) => entry.match.matched)
    .sort((a, b) => b.match.score - a.match.score);

  const exactMatches = scored.filter((s) => s.match.exact).map((s) => s.ticket);
  if (exactMatches.length === 1) {
    return {
      exactMatch: exactMatches[0],
      matches: exactMatches,
      ambiguous: false,
      normalizedQuery,
    };
  }

  const allMatches = scored.map((s) => s.ticket);
  return {
    exactMatch: allMatches.length === 1 ? allMatches[0] : null,
    matches: allMatches,
    ambiguous: allMatches.length > 1,
    normalizedQuery,
  };
}
