export function WindowsGuideSection() {
  const steps = [
    {
      num: "01",
      accent: "bg-blue-600 text-white",
      title: "Збережіть набір .ico на ПК",
      body: "Завантажте окремий файл .ico або весь набір у ZIP-архіві та розпакуйте його у постійну папку, наприклад C:\\Icons.",
    },
    {
      num: "02",
      accent: "bg-indigo-600 text-white",
      title: "Відкрийте налаштування папки",
      body: "Натисніть правою кнопкою миші на потрібній папці Windows 10 чи 11, оберіть «Властивості» та перейдіть на вкладку «Налаштування».",
    },
    {
      num: "03",
      accent: "bg-emerald-600 text-white",
      title: "Оберіть новий значок",
      body: "Натисніть «Змінити значок…» → «Огляд…», вкажіть свій файл .ico та підтвердьте зміни кнопкою «ОК».",
    },
  ];

  return (
    <section
      id="windows-guide"
      className="border-t border-slate-200 bg-white py-12 px-6"
    >
      <div className="max-w-[1400px] mx-auto">
        <div className="max-w-2xl mb-8">
          <h2 className="text-xl font-bold text-slate-900">
            Як встановити створену іконку на папку Windows
          </h2>
          <p className="text-sm text-slate-500 mt-1.5">
            Кожен завантажений файл містить реальний бінарний заголовок Windows
            ICO та всі обрані масштаби роздільної здатності.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step) => (
            <div
              key={step.num}
              className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5"
            >
              <span
                className={`inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-mono tabular-nums font-bold ${step.accent}`}
              >
                {step.num}
              </span>
              <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
