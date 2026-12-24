/** plural(1, 'report') is "1 report" and plural(2, 'report') is "2 reports". */
export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
