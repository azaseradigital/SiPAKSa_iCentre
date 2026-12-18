export function resolveQrSelection(params: {
  prevSelected: Set<string>;
  filteredStudents: string[];
  reset: boolean;
}): Set<string> {
  if (params.reset) return new Set(params.filteredStudents);
  const allowed = new Set(params.filteredStudents);
  const next = new Set<string>();
  params.prevSelected.forEach(key => {
    if (allowed.has(key)) next.add(key);
  });
  return next;
}

export function computeQrSelectAll(filteredStudents: string[], selected: Set<string>): boolean {
  return filteredStudents.length > 0 && filteredStudents.every(key => selected.has(key));
}
