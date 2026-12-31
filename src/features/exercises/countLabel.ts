/** Arabic counting: تمرينة واحدة، تمرينتين، 3 تمارين، 11 تمرينة. */
export function exerciseCountLabel(count: number): string {
  if (count === 0) return 'مفيش تمارين';
  if (count === 1) return 'تمرينة واحدة';
  if (count === 2) return 'تمرينتين';
  const lastTwo = count % 100;
  return `${count} ${lastTwo >= 3 && lastTwo <= 10 ? 'تمارين' : 'تمرينة'}`;
}
