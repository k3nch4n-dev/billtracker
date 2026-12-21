// การจัดรูปแบบเงินบาทและผลรวม
export function baht(n, { decimals = 2 } = {}) {
  const v = Number(n) || 0;
  return '฿' + v.toLocaleString('th-TH', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function sum(list) {
  return list.reduce((s, i) => s + (Number(i.amount) || 0), 0);
}
