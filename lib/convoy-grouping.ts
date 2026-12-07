const NON_GROUPABLE_TO = new Set([
  "",
  "pending to",
  "follow-up to due",
  "no to ref",
  "to attached",
  "signed to attached",
  "attached",
  "emergency-dispatch-pending",
  "n/a",
  "none",
]);

/**
 * Normalizes a Travel Order reference so only valid multi-unit TOs are grouped as convoys.
 */
export function getGroupableTravelOrderKey(toRef: string | null | undefined): string {
  const clean = (toRef || "").trim();
  if (!clean || NON_GROUPABLE_TO.has(clean.toLowerCase())) return "";
  return clean.toUpperCase();
}

export type WithConvoyGroupMeta<T> = T & {
  convoyBadge?: string;
  convoyKey?: string;
};

/**
 * Clusters records sharing a Travel Order adjacency-first and assigns `Convoy X/Y` labels.
 */
export function clusterByTravelOrder<T extends object>(
  rows: T[],
  getToRef: (row: T) => string | null | undefined
): WithConvoyGroupMeta<T>[] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = getGroupableTravelOrderKey(getToRef(row));
    if (!key) continue;
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  }

  const emitted = new Set<string>();
  const clustered: WithConvoyGroupMeta<T>[] = [];

  for (const row of rows) {
    const key = getGroupableTravelOrderKey(getToRef(row));
    if (!key) {
      clustered.push({ ...row } as WithConvoyGroupMeta<T>);
      continue;
    }
    if (emitted.has(key)) continue;
    emitted.add(key);

    const grp = groups.get(key) || [row];
    if (grp.length > 1) {
      grp.forEach((member, idx) => {
        clustered.push({
          ...member,
          convoyKey: key,
          convoyBadge: `Convoy ${idx + 1}/${grp.length}`,
        });
      });
    } else {
      clustered.push({ ...grp[0] } as WithConvoyGroupMeta<T>);
    }
  }

  return clustered;
}
