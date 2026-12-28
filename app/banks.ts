// ponytail: short hard-coded bank list; swap for the provider's bank endpoint
export const banks: [string, string][] = [['044', 'Access Bank'], ['058', 'GTBank'], ['011', 'First Bank'], ['033', 'UBA'], ['057', 'Zenith Bank'], ['001', 'Paystack Test Bank']];
export const bankName = (code: string) => banks.find(([c]) => c === code)?.[1] ?? code;
