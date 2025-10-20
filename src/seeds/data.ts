// src/seeds/data.ts
export const seedUsers = [
  { email: "alice@example.com", name: "Alice" },
  { email: "bruno@example.com", name: "Bruno" },
  { email: "carol@example.com", name: "Carol" }
];

export const seedCategories = {
  income: [
    { name: "Salário", isHouse: false },
    { name: "Bônus", isHouse: false },
    { name: "Renda Extra", isHouse: false },
    { name: "Rendimento Investimentos", isHouse: false }
  ],
  expensePersonal: [
    { name: "Alimentação", isHouse: false },
    { name: "Transporte", isHouse: false },
    { name: "Saúde", isHouse: false },
    { name: "Educação", isHouse: false },
    { name: "Lazer", isHouse: false },
    { name: "Assinaturas", isHouse: false }
  ],
  expenseHouse: [
    { name: "Aluguel/Financiamento", isHouse: true },
    { name: "Condomínio", isHouse: true },
    { name: "Energia", isHouse: true },
    { name: "Água", isHouse: true },
    { name: "Internet", isHouse: true },
    { name: "Mercado da Casa", isHouse: true },
    { name: "Manutenção", isHouse: true }
  ]
};

export function currentMonthFirstDay(tz = "America/Sao_Paulo") {
  const now = new Date();
  // normaliza para primeiro dia do mês (YYYY-MM-01)
  const y = now.getFullYear();
  const m = (now.getMonth() + 1).toString().padStart(2, "0");
  return `${y}-${m}-01`;
}
