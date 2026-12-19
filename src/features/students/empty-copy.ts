// What an empty list says once students exist. Behind pace with nothing else narrowing it is good news, not a search miss.
export function noRowsLine(behind: boolean, narrowed: boolean) {
  return behind && !narrowed ? "Everyone is on pace." : "No students match.";
}
