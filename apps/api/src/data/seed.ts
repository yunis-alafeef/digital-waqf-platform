import { createHash } from "node:crypto";
import { hashPassword } from "../auth/password.js";
import { buildSchedule, isoDate, type PaymentFrequency } from "../domain/finance.js";
import { centroid, polygonAreaSqm, toGeoJsonPolygon, type LngLat } from "../domain/geo.js";
import { reference } from "../domain/reference.js";
import type { Row, Table } from "./tables.js";

/** بيانات عرض واقعية لمحافظة إب. التواريخ نسبية لليوم حتى تبقى المتأخرات والتنبيهات منطقية. */
export const DEMO_PASSWORD = "Waqf@2026";

const day = 86_400_000;
const today = new Date();
const rel = (days: number) => isoDate(new Date(today.getTime() + days * day));
const ts = (days: number) => new Date(today.getTime() + days * day).toISOString();
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

export function buildSeed(): Record<Table, Row[]> {
  const password = hashPassword(DEMO_PASSWORD);
  const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

  const users: Row[] = [
    { user_id: uid(1), full_name: "يونس العفيف", phone: "777000001", email: "admin@waqf-ibb.ye", role: "system_admin", is_active: true },
    { user_id: uid(2), full_name: "عبدالرحمن الشرعبي", phone: "777000002", email: "officer@waqf-ibb.ye", role: "waqf_officer", is_active: true },
    { user_id: uid(3), full_name: "نبيل القاضي", phone: "777000003", email: "field@waqf-ibb.ye", role: "field_agent", is_active: true },
    { user_id: uid(4), full_name: "الشيخ أحمد المخلافي", phone: "777000004", email: "nazir@waqf-ibb.ye", role: "nazir", is_active: true },
    { user_id: uid(5), full_name: "فؤاد عبده سعيد", phone: "733100200", email: null, role: "tenant", is_active: true },
    { user_id: uid(6), full_name: "أمة الرحمن الحكيمي", phone: "771500600", email: null, role: "beneficiary", is_active: true },
    { user_id: uid(7), full_name: "سامي الأغبري", phone: "777000007", email: "sami@waqf-ibb.ye", role: "waqf_officer", is_active: false },
  ].map((u, i) => ({ ...u, password_hash: password, national_id: `0101${String(i + 1).padStart(7, "0")}`, custom_permissions: null, created_at: ts(-300 + i * 5), updated_at: ts(-30) }));

  const waqifs: Row[] = [
    ["الحاج محمد بن علي الحكيمي", "01019872231", -18000],
    ["الشيخ عبدالله بن أحمد الإرياني", "01018833410", -25000],
    ["السيدة فاطمة بنت صالح العنسي", "01017720014", -9000],
    ["الحاج قاسم سعيد المقطري", "01015544009", -6000],
    ["آل الشامي (وقف جماعي)", null, -30000],
  ].map(([full_name, national_id, d], i) => ({ waqif_id: i + 1, full_name, national_id, waqf_date: rel(d as number), phone: null, created_at: ts(-400) }));

  const waqfs: Row[] = [
    [1, 4, "وقف النور التعليمي", "charitable", "142/1398", "active", "المشنة", "وقف مخصص لدعم طلاب العلم وصيانة المدرسة الملحقة بالجامع الكبير."],
    [2, 4, "وقف آل الحكيمي الذري", "family", "77/1405", "active", "جبلة", "وقف ذري على ذرية الواقف بحسب الطبقات مع مصرف خيري للفقراء."],
    [3, null, "وقف بئر الرحمة", "charitable", "210/1420", "active", "السبرة", "وقف سقيا الماء للمارة وصيانة البئر ومجاريها."],
    [4, 4, "وقف السائلة الزراعي", "joint", "35/1385", "under_review", "ذي السفال", "أراضٍ زراعية في وادي السائلة يصرف ريعها مناصفة بين الجامع وذرية الواقف."],
    [5, null, "وقف الجامع الكبير بإب", "charitable", "9/1360", "active", "الظهار", "أعيان معمورة ومحلات تجارية حول الجامع الكبير لصيانته ورواتب القائمين عليه."],
    [3, null, "وقف دار الأيتام", "charitable", "301/1431", "inactive", "المشنة", "وقف موقوف مؤقتًا لحين استكمال إجراءات نقل النظارة."],
  ].map(([waqif_id, nazirIndex, waqf_name, waqf_type, deed_number, status, district, description], i) => ({
    waqf_id: i + 1, waqif_id, nazir_user_id: nazirIndex ? uid(nazirIndex as number) : null, waqf_name, waqf_type, deed_number, status, district, description,
    established_at: rel(-12000 + i * 900), archived_at: null, created_at: ts(-280 + i * 12), updated_at: ts(-20 + i),
  }));

  const propertyDefs: [number, string, string, string, string, number, string, LngLat | null][] = [
    [1, "مبنى المدرسة الملحقة", "built", "حي المشنة، شارع العدين", "leased", 52000000, "المشنة", [44.1712, 13.9741]],
    [1, "محل تجاري رقم 1", "shop", "سوق المشنة الشعبي", "leased", 9000000, "المشنة", [44.1730, 13.9758]],
    [1, "محل تجاري رقم 2", "shop", "سوق المشنة الشعبي", "vacant", 8500000, "المشنة", [44.1733, 13.9760]],
    [2, "أرض الجرف الزراعية", "agricultural", "جبلة، وادي الجرف", "leased", 30000000, "جبلة", [44.1478, 13.9195]],
    [2, "بيت الحكيمي القديم", "built", "جبلة القديمة، حارة الجامع", "maintenance", 26000000, "جبلة", [44.1503, 13.9221]],
    [3, "عرصة البئر", "plot", "السبرة، طريق تعز القديم", "vacant", 6000000, "السبرة", [44.1905, 13.9481]],
    [4, "أرض السائلة العليا", "agricultural", "ذي السفال، وادي السائلة", "leased", 41000000, "ذي السفال", [44.1392, 13.8402]],
    [4, "أرض السائلة السفلى", "agricultural", "ذي السفال، وادي السائلة", "vacant", 22000000, "ذي السفال", [44.1431, 13.8366]],
    [5, "عمارة الجامع الاستثمارية", "investment", "الظهار، شارع تعز", "leased", 140000000, "الظهار", [44.1820, 13.9672]],
    [5, "دكاكين سوق الظهار", "shop", "الظهار، سوق الجامع", "leased", 18000000, "الظهار", [44.1811, 13.9668]],
    [5, "شقة سكنية - الدور الثالث", "built", "الظهار، شارع تعز", "leased", 15000000, "الظهار", [44.1822, 13.9674]],
    [6, "دار الأيتام", "built", "المشنة، جوار مستشفى الثورة", "maintenance", 33000000, "المشنة", null],
    [2, "عرصة المسيلة", "plot", "جبلة، المسيلة", "vacant", 4500000, "جبلة", null],
  ];

  const properties: Row[] = [];
  const gis_parcels: Row[] = [];
  propertyDefs.forEach(([waqf_id, property_name, property_type, address, status, value, district, point], i) => {
    const id = i + 1;
    let area: number | null = [1250, 36, 32, 8400, 410, 960, 12600, 7300, 1800, 140, 160, 900, 520][i];
    if (point) {
      const size = property_type === "agricultural" ? 0.0011 : property_type === "plot" ? 0.00025 : 0.00012;
      const [lng, lat] = point;
      const ring: LngLat[] = [[lng - size, lat - size * 0.7], [lng + size * 1.1, lat - size * 0.6], [lng + size * 0.9, lat + size * 0.8], [lng - size * 0.8, lat + size * 0.6]];
      area = polygonAreaSqm(ring);
      const [clng, clat] = centroid(ring);
      gis_parcels.push({ parcel_id: gis_parcels.length + 1, property_id: id, boundary_geojson: toGeoJsonPolygon(ring), centroid_lng: clng, centroid_lat: clat, area_sqm: area, survey_date: rel(-200 + i * 9), surveyed_by: uid(3), created_at: ts(-200 + i * 9) });
    }
    properties.push({ property_id: id, waqf_id, property_code: reference("property", id), property_name, property_type, address, district, area_sqm: area, estimated_value: value.toFixed(2), status, description: null, archived_at: null, created_at: ts(-260 + i * 7), updated_at: ts(-10) });
  });

  const encroachments: Row[] = [
    { encroachment_id: 1, property_id: 4, title: "بناء سور على الحد الشمالي", description: "قام أحد المجاورين ببناء سور حجري داخل حدود الأرض بعمق 3 أمتار تقريبًا.", observed_at: rel(-40), severity: "high", status: "under_followup", latitude: 13.9203, longitude: 44.1481, reported_by: uid(3), notes: "تم إشعار الجهة الأمنية ورفع مذكرة للمحكمة.", created_at: ts(-40) },
    { encroachment_id: 2, property_id: 7, title: "زراعة جزء من الأرض دون عقد", description: "استغلال قرابة 600 م² من الجهة الغربية للزراعة دون عقد إيجار.", observed_at: rel(-12), severity: "medium", status: "open", latitude: 13.8399, longitude: 44.1378, reported_by: uid(3), notes: null, created_at: ts(-12) },
    { encroachment_id: 3, property_id: 6, title: "رمي مخلفات بناء", description: "مخلفات بناء في العرصة تعيق الوصول للبئر.", observed_at: rel(-90), severity: "low", status: "resolved", latitude: 13.9483, longitude: 44.1907, reported_by: uid(3), notes: "أزيلت المخلفات بالتنسيق مع المجلس المحلي.", created_at: ts(-90) },
  ];

  const docDefs: [number | null, number | null, string, string, string, number][] = [
    [1, null, "حجة وقف النور التعليمي", "deed", "application/pdf", -9000],
    [2, null, "بصيرة آل الحكيمي - الطبقة الأولى", "basira", "image/jpeg", -12000],
    [2, 4, "مسودة حدود أرض الجرف", "survey", "application/pdf", -400],
    [4, 7, "عقد إيجار أرض السائلة العليا", "contract", "application/pdf", -300],
    [5, 9, "رخصة بناء عمارة الجامع", "permit", "application/pdf", -2000],
    [3, 6, "محضر معاينة عرصة البئر", "survey", "image/png", -95],
    [5, null, "حجة وقف الجامع الكبير", "deed", "application/pdf", -20000],
    [1, 1, "صور مبنى المدرسة", "photo", "image/jpeg", -60],
  ];
  const documents: Row[] = docDefs.map(([waqf_id, property_id, title, doc_type, mime, d], i) => ({
    document_id: `10000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, waqf_id, property_id, uploaded_by: uid(i % 2 ? 3 : 2), title, doc_type,
    doc_date: rel(d), original_filename: `${title}.${mime.split("/")[1].replace("jpeg", "jpg")}`, mime_type: mime, size_bytes: 180_000 + i * 73_000,
    storage_path: `seed/${i + 1}`, sha256_hash: sha(title), status: i === 1 ? "needs_review" : "uploaded", ocr_text: null, notes: null, archived_at: null, created_at: ts(-200 + i * 20), updated_at: ts(-200 + i * 20),
  }));

  const waqif_conditions: Row[] = [
    [1, "طلاب العلم", "يصرف ريع الوقف على طلبة العلم الشرعي والمدرسة الملحقة بالجامع، يقدم الأحوج فالأحوج.", "طلاب المدرسة", 1, "60.00", null],
    [1, "صيانة المدرسة", "يقتطع من الريع ما يلزم لصيانة مبنى المدرسة وترميمه قبل أي صرف آخر.", "صيانة الأصل", 0, null, "250000.00"],
    [1, "أجور المعلمين", "يصرف على المعلمين القائمين بالتدريس في المدرسة.", "المعلمون", 2, "40.00", null],
    [2, "ذرية الواقف", "على أولاد الواقف ثم أولاد أولاده طبقة بعد طبقة، للذكر مثل حظ الأنثيين.", "الذرية", 1, "80.00", null],
    [2, "الفقراء والمساكين", "ما بقي يصرف على الفقراء من أهل جبلة.", "الفقراء", 2, "20.00", null],
    [5, "صيانة الجامع", "يصرف على صيانة الجامع الكبير وفرشه وإنارته.", "صيانة الجامع", 1, "50.00", null],
    [5, "الإمام والمؤذن", "رواتب الإمام والمؤذن والقيّم.", "القائمون على الجامع", 2, "50.00", null],
  ].map(([waqf_id, condition_title, condition_text, channel, priority_order, share_percentage, fixed_amount], i) => ({ condition_id: i + 1, waqf_id, condition_title, condition_text, channel, priority_order: (priority_order as number) + 1, share_percentage, fixed_amount, reference_document_id: waqf_id === 1 ? documents[0].document_id : waqf_id === 2 ? documents[1].document_id : documents[6].document_id, created_at: ts(-200) }));

  const beneficiaries: Row[] = [
    ["مدرسة النور لتحفيظ القرآن", "جهة خيرية", "04442211", null],
    ["عبدالكريم محمد الحكيمي", "ذرية", "771200300", "YE15CBYE0001000000123456"],
    ["أمة الرحمن الحكيمي", "ذرية", "771500600", "YE15CBYE0001000000654321"],
    ["صالح محمد الحكيمي", "ذرية", "773900100", null],
    ["جمعية جبلة الخيرية", "جهة خيرية", "04402233", "YE15IBYE0002000000987654"],
    ["الأستاذ ناصر العديني", "معلم", "777300400", null],
    ["الأستاذة سعاد اليريمي", "معلم", "777300500", null],
    ["إمام الجامع الكبير", "قائم على المسجد", "777300600", null],
  ].map(([full_name, category, phone, bank_iban], i) => ({ beneficiary_id: i + 1, user_id: full_name === "أمة الرحمن الحكيمي" ? uid(6) : null, full_name, category, phone, national_id: `0102${String(i + 10).padStart(7, "0")}`, bank_iban, is_active: true, created_at: ts(-190) }));

  const waqf_beneficiaries: Row[] = [
    [1, 1, 1, "100.00"], [1, 6, 3, "50.00"], [1, 7, 3, "50.00"],
    [2, 2, 4, "40.00"], [2, 3, 4, "20.00"], [2, 4, 4, "40.00"], [2, 5, 5, "100.00"],
    [5, 8, 7, "100.00"],
  ].map(([waqf_id, beneficiary_id, condition_id, share_percentage], i) => ({ entitlement_id: i + 1, waqf_id, beneficiary_id, condition_id, share_percentage, created_at: ts(-180) }));

  const tenants: Row[] = [
    ["فؤاد عبده سعيد", "01013344556", "733100200", uid(5)],
    ["مؤسسة الرواد التعليمية", "CR-IB-2231", "04411220", null],
    ["حمود علي الريمي", "01016677889", "777812345", null],
    ["مصطفى أحمد الجبلي", "01012233445", "771234567", null],
    ["شركة إب للاستثمار العقاري", "CR-IB-0912", "04420010", null],
    ["مختار سعيد البعداني", "01019988776", "733445566", null],
    ["عائشة قائد الصبري", "01014455667", "770998877", null],
  ].map(([full_name, national_id_or_cr, phone, user_id], i) => ({ tenant_id: i + 1, full_name, national_id_or_cr, phone, user_id, created_at: ts(-250) }));

  const contractDefs: [number, number, number, number, string, PaymentFrequency, string][] = [
    // property, tenant, startOffset, years, rent, frequency, status
    [1, 2, -420, 1, "3600000.00", "quarterly", "active"],
    [2, 1, -300, 1, "720000.00", "monthly", "active"],
    [4, 4, -700, 3, "900000.00", "annual", "active"],
    [7, 3, -500, 3, "1200000.00", "semiannual", "active"],
    [9, 5, -330, 1, "9600000.00", "quarterly", "active"],
    [10, 1, -200, 1, "480000.00", "monthly", "active"],
    [11, 7, -340, 1, "1080000.00", "monthly", "active"],
    [3, 6, -800, 1, "600000.00", "monthly", "expired"],
    [8, 6, 10, 3, "540000.00", "annual", "draft"],
  ];
  const lease_contracts: Row[] = [];
  const invoices: Row[] = [];
  const payments: Row[] = [];
  const financial_transactions: Row[] = [];
  const todayIso = rel(0);

  contractDefs.forEach(([property_id, tenant_id, startOffset, years, annual_rent, payment_frequency, contract_status], i) => {
    const contract_id = i + 1;
    const start_date = rel(startOffset);
    let end_date = rel(startOffset + years * 365);
    if (contract_id === 1) end_date = rel(25); // ينتهي قريبًا بعد تجديد سابق
    if (contract_id === 7) end_date = rel(48);
    const property = properties[property_id - 1];
    lease_contracts.push({ contract_id, property_id, tenant_id, approved_by: contract_status === "draft" ? null : uid(4), contract_number: reference("contract", contract_id, new Date(start_date).getFullYear()), contract_type: property.property_type, start_date, end_date, annual_rent, payment_frequency, terms: "يلتزم المستأجر بالمحافظة على العين المؤجرة وعدم إحداث أي تغيير فيها إلا بإذن كتابي من إدارة الأوقاف، ويسدد الأجرة في مواعيدها المحددة.", contract_status, termination_date: null, termination_reason: null, renewed_from_id: null, created_at: ts(startOffset - 5), updated_at: ts(startOffset - 5) });
    if (contract_status === "draft") return;
    for (const item of buildSchedule({ start_date, end_date, annual_rent, payment_frequency })) {
      const invoice_id = invoices.length + 1;
      invoices.push({ invoice_id, contract_id, invoice_number: reference("invoice", invoice_id, new Date(item.due_date).getFullYear()), due_date: item.due_date, amount_due: item.amount_due, created_at: ts(startOffset) });
      const daysAgo = (Date.parse(todayIso) - Date.parse(item.due_date)) / day;
      if (daysAgo < 0) continue;
      // سلوك دفع متنوع: بعض المستأجرين ملتزمون، وبعضهم متأخر جزئيًا.
      const lateTenant = tenant_id === 3 || tenant_id === 6 || (tenant_id === 1 && daysAgo < 70);
      const partialTenant = tenant_id === 4 && daysAgo < 400;
      if (lateTenant && daysAgo < 200) continue;
      const amount = partialTenant ? (Number(item.amount_due) / 2).toFixed(2) : item.amount_due;
      const payment_id = payments.length + 1;
      const payment_date = new Date(Date.parse(item.due_date) + (3 + (invoice_id % 9)) * day).toISOString();
      if (payment_date > new Date().toISOString()) continue;
      const tenant = tenants[tenant_id - 1];
      payments.push({ payment_id, invoice_id, collected_by: uid(2), amount_paid: amount, payment_date, payment_method: invoice_id % 3 === 0 ? "bank_transfer" : "cash", payer_name: tenant.full_name, receipt_number: reference("receipt", payment_id, new Date(payment_date).getFullYear()), notes: null });
      financial_transactions.push({ transaction_id: financial_transactions.length + 1, transaction_type: "revenue", category: "rent", amount, transaction_date: payment_date.slice(0, 10), description: `تحصيل إيجار - ${property.property_name}`, party_name: tenant.full_name, waqf_id: property.waqf_id, property_id, contract_id, payment_id, recorded_by: uid(2), created_at: payment_date, updated_at: payment_date });
    }
  });

  const expenses: [number, number | null, string, string, string, number][] = [
    [1, 1, "maintenance", "185000.00", "ترميم سقف مبنى المدرسة", -150],
    [5, 9, "maintenance", "420000.00", "صيانة المصاعد والمضخات", -95],
    [2, 5, "maintenance", "760000.00", "ترميم بيت الحكيمي القديم", -30],
    [4, null, "survey", "90000.00", "رسوم مساحة وتحديد حدود أرض السائلة", -60],
    [5, null, "utilities", "130000.00", "فواتير كهرباء وماء الجامع", -15],
    [3, 6, "services", "45000.00", "إزالة مخلفات بناء من العرصة", -88],
  ];
  for (const [waqf_id, property_id, category, amount, description, d] of expenses) {
    financial_transactions.push({ transaction_id: financial_transactions.length + 1, transaction_type: "expense", category, amount, transaction_date: rel(d), description, party_name: "مقاول/جهة خدمات", waqf_id, property_id, contract_id: null, payment_id: null, recorded_by: uid(2), created_at: ts(d), updated_at: ts(d) });
  }

  const distribution_runs: Row[] = [{ run_id: 1, run_number: reference("run", 1), waqf_id: 2, period_start: rel(-365), period_end: rel(-185), available_amount: "450000.00", allocated_amount: "450000.00", status: "approved", computed_by: uid(2), approved_by: uid(4), approved_at: ts(-180), warnings: [], created_at: ts(-182) }];
  const disbursements: Row[] = [
    [4, "144000.00"], [5, "72000.00"], [6, "144000.00"], [7, "90000.00"],
  ].map(([entitlement_id, amount], i) => ({ disbursement_id: i + 1, run_id: 1, entitlement_id, amount, status: "paid", approved_by: uid(4), disbursement_date: rel(-175), created_at: ts(-180) }));

  const requestDefs: [string, string, string, string, string, string, number | null, number][] = [
    ["rental", "طلب استئجار المحل رقم 2", "أرغب في استئجار المحل رقم 2 في سوق المشنة لنشاط بيع القرطاسية.", "new", "خالد منصور الوصابي", "771010101", 3, -2],
    ["maintenance", "تسرب مياه في الشقة السكنية", "يوجد تسرب مياه من سقف الحمام منذ أسبوعين ويحتاج إلى صيانة عاجلة.", "in_review", "عائشة قائد الصبري", "770998877", 11, -6],
    ["report", "بلاغ عن تعدٍّ على أرض السائلة", "شوهد أشخاص يحفرون أساسات في الجهة الغربية من أرض السائلة العليا.", "accepted", "مواطن متعاون", "773777888", 7, -14],
    ["entitlement", "إثبات استحقاق من وقف آل الحكيمي", "أطلب إثبات استحقاقي بصفتي من ذرية الواقف مع إرفاق شهادة الميلاد.", "in_review", "مروان صالح الحكيمي", "772345678", null, -9],
    ["inquiry", "الاستفسار عن موعد تجديد العقد", "متى يبدأ تجديد عقد المحل في سوق الظهار؟", "completed", "فؤاد عبده سعيد", "733100200", 10, -21],
    ["complaint", "شكوى من تأخر الصيانة", "تقدمت بطلب صيانة سابق ولم يتم التواصل معي.", "rejected", "مختار سعيد البعداني", "733445566", null, -30],
  ];
  const service_requests: Row[] = requestDefs.map(([request_type, subject, description, request_status, requester_name, requester_phone, property_id, d], i) => ({
    request_id: i + 1, reference_number: reference("request", 1040 + i), requester_user_id: requester_phone === "733100200" ? uid(5) : null, requester_name, requester_phone, property_id, handled_by: request_status === "new" ? null : uid(2), request_type, request_status, subject, description, attachments: [], submitted_at: ts(d), updated_at: ts(d + 1),
  }));
  const request_notes: Row[] = [
    { note_id: 1, request_id: 2, author_id: uid(2), note: "تم تحويل الطلب لفني الصيانة وسيتم التواصل خلال يومين.", status_to: "in_review", is_public: true, created_at: ts(-5) },
    { note_id: 2, request_id: 3, author_id: uid(2), note: "تم تكليف المندوب الميداني بالمعاينة وتسجيل حالة تعدٍّ.", status_to: "accepted", is_public: true, created_at: ts(-12) },
    { note_id: 3, request_id: 5, author_id: uid(2), note: "يبدأ التجديد قبل انتهاء العقد بثلاثين يومًا، وسنرسل لك إشعارًا.", status_to: "completed", is_public: true, created_at: ts(-20) },
    { note_id: 4, request_id: 6, author_id: uid(2), note: "تمت معالجة طلب الصيانة السابق برقم REQ مختلف، يرجى المتابعة به.", status_to: "rejected", is_public: true, created_at: ts(-28) },
  ];

  const notifications: Row[] = [
    { notification_id: 1, user_id: uid(1), title: "عقد يقترب من الانتهاء", body: `العقد ${lease_contracts[0].contract_number} ينتهي خلال 25 يومًا.`, link: "/dashboard/contracts/1", is_read: false, created_at: ts(-1) },
    { notification_id: 2, user_id: uid(1), title: "طلب استئجار جديد", body: "وصل طلب استئجار للمحل رقم 2.", link: "/dashboard/requests/1", is_read: false, created_at: ts(-2) },
    { notification_id: 3, user_id: uid(1), title: "تعدٍّ جديد مسجل", body: "سجل المندوب الميداني حالة تعدٍّ على أرض السائلة العليا.", link: "/dashboard/properties/encroachments", is_read: true, created_at: ts(-12) },
    { notification_id: 4, user_id: uid(5), title: "دفعة مستحقة", body: "لديك دفعة إيجار مستحقة لمحل سوق المشنة.", link: "/portal/me", is_read: false, created_at: ts(-3) },
  ];

  return { users, waqifs, waqfs, properties, gis_parcels, encroachments, documents, waqif_conditions, beneficiaries, waqf_beneficiaries, tenants, lease_contracts, invoices, payments, financial_transactions, distribution_runs, disbursements, service_requests, request_notes, notifications, audit_logs: [] };
}
