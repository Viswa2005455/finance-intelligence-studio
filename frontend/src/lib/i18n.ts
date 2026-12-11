/** Interface languages. The menu, section names, page titles, the bottom bar and other navigation text are translated;
 * detailed text inside each tool is still English. Translations should be reviewed by native speakers before public use.
 * Each language lists its translations in the same order as KEYS; a test checks every list is complete. */

export interface Lang { code: string; name: string; english: string; dir: 'ltr' | 'rtl' }

export const LANGS: Lang[] = [
  { code: 'en', name: 'English', english: 'English', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', dir: 'ltr' },
  { code: 'ta', name: 'தமிழ்', english: 'Tamil', dir: 'ltr' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu', dir: 'ltr' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali', dir: 'ltr' },
  { code: 'es', name: 'Español', english: 'Spanish', dir: 'ltr' },
  { code: 'fr', name: 'Français', english: 'French', dir: 'ltr' },
  { code: 'de', name: 'Deutsch', english: 'German', dir: 'ltr' },
  { code: 'pt', name: 'Português', english: 'Portuguese', dir: 'ltr' },
  { code: 'ar', name: 'العربية', english: 'Arabic', dir: 'rtl' },
  { code: 'zh', name: '简体中文', english: 'Chinese (Simplified)', dir: 'ltr' },
  { code: 'ja', name: '日本語', english: 'Japanese', dir: 'ltr' },
];

export const KEYS = [
  // menu sections
  'Overview', 'All tools', 'My Projects', 'Upload & Analyse', 'Budgeting', 'Forecasting', 'Variance Analysis', 'Cost & Management Accounting',
  'Month-end Close', 'Investing Tools', "Accountant's Toolkit", 'Advisory Toolkit', 'Calculators', 'Compliance Calendar', 'Financial Statements',
  'Ratio Analysis', 'Cash Flow & Working Capital', 'Accounting & Audit', 'Red-Flag Detector', 'Peer Comparison', 'Scenario Planning',
  'Sensitivity Analysis', 'DCF Valuation', 'Investment Appraisal', 'Investment Analytics', 'Markets & Risk', 'Income Tax', 'GST Returns',
  'Excel Model Checker', 'Data & Code Lab', 'AI Finance Assistant', 'AI Model Health', 'Reports & Exports', 'Glossary', 'Self-check',
  'Methodology Library', 'Settings',
  // menu groups
  'Workspace', 'Planning', 'Analysis', 'Valuation & risk', 'Tax & compliance', 'Tools', 'Reference',
  // everyday interface words
  'Home', 'Upload', 'Menu', 'Search', 'Pinned', 'Language', 'Send feedback', 'Sign out', 'What it is', 'Why use it', 'About',
  'Every part of Finlight in one place. Tap a tile to open it.',
  // added later
  'My Money', 'Protect My Money', 'Bottom Line', 'Tax around the world', 'Money planner', 'Business tools', 'Charts and insights', 'Borrowing tools', 'Everyday helpers', 'Insurance and protection', 'Life stages', 'Bookkeeping tools', 'Analysis lab', 'Growth tools', 'My data on this device', 'Practice quiz', 'Money log', 'Budget vs actual', 'Monthly report', 'Bills and reminders', 'Net worth history', 'Invoices: who owes me', 'Tax folder', 'Savings goals', 'Shared expenses', 'Today',
] as const;

type Row = readonly string[];
const T: Record<string, Row> = {
  hi: [
    'अवलोकन', 'सभी टूल', 'मेरे प्रोजेक्ट', 'अपलोड और विश्लेषण', 'बजट', 'पूर्वानुमान', 'अंतर विश्लेषण', 'लागत एवं प्रबंधन लेखांकन',
    'माह-अंत समापन', 'निवेश टूल', 'लेखाकार टूलकिट', 'सलाहकार टूलकिट', 'कैलकुलेटर', 'अनुपालन कैलेंडर', 'वित्तीय विवरण',
    'अनुपात विश्लेषण', 'नकदी प्रवाह और कार्यशील पूंजी', 'लेखांकन और ऑडिट', 'जोखिम संकेत जाँच', 'समकक्ष तुलना', 'परिदृश्य योजना',
    'संवेदनशीलता विश्लेषण', 'DCF मूल्यांकन', 'निवेश मूल्यांकन', 'निवेश विश्लेषण', 'बाज़ार और जोखिम', 'आयकर', 'GST रिटर्न',
    'Excel मॉडल जाँच', 'डेटा और कोड लैब', 'AI वित्त सहायक', 'AI मॉडल स्थिति', 'रिपोर्ट और निर्यात', 'शब्दावली', 'स्व-जाँच',
    'पद्धति पुस्तकालय', 'सेटिंग्स',
    'कार्यक्षेत्र', 'योजना', 'विश्लेषण', 'मूल्यांकन और जोखिम', 'कर और अनुपालन', 'टूल', 'संदर्भ',
    'होम', 'अपलोड', 'मेन्यू', 'खोजें', 'पिन किए गए', 'भाषा', 'प्रतिक्रिया भेजें', 'साइन आउट', 'यह क्या है', 'क्यों उपयोग करें', 'के बारे में',
    'Finlight का हर हिस्सा एक जगह। खोलने के लिए किसी टाइल पर टैप करें।',
    'मेरा पैसा', 'अपने पैसे की सुरक्षा', 'निचोड़ (सभी नतीजे)', 'दुनिया भर में टैक्स', 'पैसे की योजना', 'व्यापार उपकरण', 'चार्ट और जानकारी', 'उधार के उपकरण', 'रोज़मर्रा के सहायक', 'बीमा और सुरक्षा', 'जीवन के पड़ाव', 'बहीखाता उपकरण', 'विश्लेषण प्रयोगशाला', 'विकास के उपकरण', 'इस डिवाइस पर मेरा डेटा', 'अभ्यास प्रश्नोत्तरी', 'खर्च का लेखा', 'बजट बनाम वास्तविक', 'मासिक रिपोर्ट', 'बिल और रिमाइंडर', 'नेट वर्थ इतिहास', 'इनवॉइस: मुझे कौन देगा', 'टैक्स फ़ोल्डर', 'बचत लक्ष्य', 'साझा खर्च', 'आज',
  ],
  ta: [
    'கண்ணோட்டம்', 'அனைத்து கருவிகள்', 'என் திட்டங்கள்', 'பதிவேற்றம் & பகுப்பாய்வு', 'வரவு செலவுத் திட்டம்', 'முன்கணிப்பு', 'மாறுபாடு பகுப்பாய்வு', 'செலவு & மேலாண்மைக் கணக்கியல்',
    'மாத இறுதி முடிப்பு', 'முதலீட்டுக் கருவிகள்', 'கணக்காளர் கருவித்தொகுப்பு', 'ஆலோசனைக் கருவித்தொகுப்பு', 'கணிப்பான்கள்', 'இணக்க நாட்காட்டி', 'நிதி அறிக்கைகள்',
    'விகித பகுப்பாய்வு', 'பணப்புழக்கம் & நடைமுறை மூலதனம்', 'கணக்கியல் & தணிக்கை', 'எச்சரிக்கை அறிகுறி கண்டறிதல்', 'சக நிறுவன ஒப்பீடு', 'சூழ்நிலைத் திட்டமிடல்',
    'உணர்திறன் பகுப்பாய்வு', 'DCF மதிப்பீடு', 'முதலீட்டு மதிப்பீடு', 'முதலீட்டு பகுப்பாய்வு', 'சந்தைகள் & இடர்', 'வருமான வரி', 'GST தாக்கல்கள்',
    'Excel மாதிரி சரிபார்ப்பு', 'தரவு & குறியீட்டு ஆய்வகம்', 'AI நிதி உதவியாளர்', 'AI மாதிரி நிலை', 'அறிக்கைகள் & ஏற்றுமதி', 'சொற்களஞ்சியம்', 'சுய சரிபார்ப்பு',
    'முறைமை நூலகம்', 'அமைப்புகள்',
    'பணியிடம்', 'திட்டமிடல்', 'பகுப்பாய்வு', 'மதிப்பீடு & இடர்', 'வரி & இணக்கம்', 'கருவிகள்', 'குறிப்பு',
    'முகப்பு', 'பதிவேற்றம்', 'பட்டியல்', 'தேடல்', 'பொருத்தப்பட்டவை', 'மொழி', 'கருத்து அனுப்பு', 'வெளியேறு', 'இது என்ன', 'ஏன் பயன்படுத்த வேண்டும்', 'பற்றி',
    'Finlight-இன் அனைத்துப் பகுதிகளும் ஒரே இடத்தில். திறக்க ஒரு ஓடுவைத் தட்டவும்.',
    'என் பணம்', 'உங்கள் பணத்தைப் பாதுகாக்க', 'இறுதி முடிவு', 'உலக நாடுகளின் வரி', 'பண திட்டமிடல்', 'வணிக கருவிகள்', 'வரைபடங்கள் மற்றும் நுண்ணறிவு', 'கடன் கருவிகள்', 'அன்றாட உதவிகள்', 'காப்பீடு மற்றும் பாதுகாப்பு', 'வாழ்க்கை கட்டங்கள்', 'கணக்குப் பதிவு கருவிகள்', 'பகுப்பாய்வு ஆய்வகம்', 'வளர்ச்சி கருவிகள்', 'இந்தச் சாதனத்தில் என் தரவு', 'பயிற்சி வினாடி வினா', 'பணப் பதிவேடு', 'வரவுசெலவு vs உண்மை', 'மாதாந்திர அறிக்கை', 'பில்கள் மற்றும் நினைவூட்டல்கள்', 'நிகர மதிப்பு வரலாறு', 'விலைப்பட்டியல்: யார் தர வேண்டும்', 'வரி கோப்புறை', 'சேமிப்பு இலக்குகள்', 'பகிர்ந்த செலவுகள்', 'இன்று',
  ],
  te: [
    'అవలోకనం', 'అన్ని సాధనాలు', 'నా ప్రాజెక్టులు', 'అప్‌లోడ్ & విశ్లేషణ', 'బడ్జెట్', 'అంచనా', 'వ్యత్యాస విశ్లేషణ', 'వ్యయ & నిర్వహణ అకౌంటింగ్',
    'నెలాఖరు ముగింపు', 'పెట్టుబడి సాధనాలు', 'అకౌంటెంట్ టూల్‌కిట్', 'సలహా టూల్‌కిట్', 'కాలిక్యులేటర్లు', 'అనుపాలన క్యాలెండర్', 'ఆర్థిక నివేదికలు',
    'నిష్పత్తి విశ్లేషణ', 'నగదు ప్రవాహం & వర్కింగ్ క్యాపిటల్', 'అకౌంటింగ్ & ఆడిట్', 'హెచ్చరిక సంకేతాల గుర్తింపు', 'సహచర సంస్థల పోలిక', 'దృశ్య ప్రణాళిక',
    'సున్నితత్వ విశ్లేషణ', 'DCF మూల్యాంకనం', 'పెట్టుబడి అంచనా', 'పెట్టుబడి విశ్లేషణ', 'మార్కెట్లు & రిస్క్', 'ఆదాయపు పన్ను', 'GST రిటర్నులు',
    'Excel మోడల్ తనిఖీ', 'డేటా & కోడ్ ల్యాబ్', 'AI ఆర్థిక సహాయకుడు', 'AI మోడల్ స్థితి', 'నివేదికలు & ఎగుమతులు', 'పదకోశం', 'స్వీయ తనిఖీ',
    'పద్ధతుల గ్రంథాలయం', 'సెట్టింగ్‌లు',
    'కార్యస్థలం', 'ప్రణాళిక', 'విశ్లేషణ', 'మూల్యాంకనం & రిస్క్', 'పన్ను & అనుపాలన', 'సాధనాలు', 'సూచన',
    'హోమ్', 'అప్‌లోడ్', 'మెనూ', 'శోధన', 'పిన్ చేసినవి', 'భాష', 'అభిప్రాయం పంపండి', 'సైన్ అవుట్', 'ఇది ఏమిటి', 'ఎందుకు ఉపయోగించాలి', 'గురించి',
    'Finlight యొక్క ప్రతి భాగం ఒకే చోట. తెరవడానికి ఒక టైల్‌ను నొక్కండి.',
    'నా డబ్బు', 'మీ డబ్బును రక్షించుకోండి', 'తుది ఫలితం', 'ప్రపంచ దేశాల పన్ను', 'డబ్బు ప్రణాళిక', 'వ్యాపార సాధనాలు', 'చార్టులు మరియు అంతర్దృష్టులు', 'రుణ సాధనాలు', 'రోజువారీ సహాయకాలు', 'బీమా మరియు రక్షణ', 'జీవిత దశలు', 'బుక్‌కీపింగ్ సాధనాలు', 'విశ్లేషణ ప్రయోగశాల', 'వృద్ధి సాధనాలు', 'ఈ పరికరంలో నా డేటా', 'సాధన క్విజ్', 'డబ్బు లాగ్', 'బడ్జెట్ vs వాస్తవం', 'నెలవారీ నివేదిక', 'బిల్లులు మరియు రిమైండర్లు', 'నికర విలువ చరిత్ర', 'ఇన్వాయిస్‌లు: నాకు ఎవరు ఇవ్వాలి', 'పన్ను ఫోల్డర్', 'పొదుపు లక్ష్యాలు', 'పంచుకున్న ఖర్చులు', 'ఈరోజు',
  ],
  bn: [
    'সারসংক্ষেপ', 'সব টুল', 'আমার প্রকল্প', 'আপলোড ও বিশ্লেষণ', 'বাজেট', 'পূর্বাভাস', 'পার্থক্য বিশ্লেষণ', 'খরচ ও ব্যবস্থাপনা হিসাব',
    'মাস-শেষ সমাপন', 'বিনিয়োগ টুল', 'হিসাবরক্ষক টুলকিট', 'পরামর্শ টুলকিট', 'ক্যালকুলেটর', 'সম্মতি ক্যালেন্ডার', 'আর্থিক বিবরণী',
    'অনুপাত বিশ্লেষণ', 'নগদ প্রবাহ ও কার্যকরী মূলধন', 'হিসাব ও নিরীক্ষা', 'সতর্ক সংকেত শনাক্তকরণ', 'সমকক্ষ তুলনা', 'পরিস্থিতি পরিকল্পনা',
    'সংবেদনশীলতা বিশ্লেষণ', 'DCF মূল্যায়ন', 'বিনিয়োগ মূল্যায়ন', 'বিনিয়োগ বিশ্লেষণ', 'বাজার ও ঝুঁকি', 'আয়কর', 'GST রিটার্ন',
    'Excel মডেল পরীক্ষা', 'ডেটা ও কোড ল্যাব', 'AI অর্থ সহায়ক', 'AI মডেলের অবস্থা', 'রিপোর্ট ও রপ্তানি', 'শব্দকোষ', 'স্ব-পরীক্ষা',
    'পদ্ধতি গ্রন্থাগার', 'সেটিংস',
    'কর্মক্ষেত্র', 'পরিকল্পনা', 'বিশ্লেষণ', 'মূল্যায়ন ও ঝুঁকি', 'কর ও সম্মতি', 'টুল', 'রেফারেন্স',
    'হোম', 'আপলোড', 'মেনু', 'খুঁজুন', 'পিন করা', 'ভাষা', 'মতামত পাঠান', 'সাইন আউট', 'এটি কী', 'কেন ব্যবহার করবেন', 'সম্পর্কে',
    'Finlight-এর সব অংশ এক জায়গায়। খুলতে একটি টাইলে ট্যাপ করুন।',
    'আমার টাকা', 'আপনার টাকা সুরক্ষিত রাখুন', 'চূড়ান্ত ফলাফল', 'বিশ্বের বিভিন্ন দেশের কর', 'অর্থ পরিকল্পনা', 'ব্যবসার সরঞ্জাম', 'চার্ট ও অন্তর্দৃষ্টি', 'ঋণের সরঞ্জাম', 'প্রতিদিনের সহায়ক', 'বীমা ও সুরক্ষা', 'জীবনের ধাপ', 'হিসাব লেখার সরঞ্জাম', 'বিশ্লেষণ ল্যাব', 'প্রবৃদ্ধির সরঞ্জাম', 'এই ডিভাইসে আমার ডেটা', 'অনুশীলন কুইজ', 'অর্থের খাতা', 'বাজেট বনাম প্রকৃত', 'মাসিক প্রতিবেদন', 'বিল ও অনুস্মারক', 'নিট সম্পদের ইতিহাস', 'ইনভয়েস: কে আমাকে দেবে', 'ট্যাক্স ফোল্ডার', 'সঞ্চয়ের লক্ষ্য', 'ভাগ করা খরচ', 'আজ',
  ],
  es: [
    'Resumen', 'Todas las herramientas', 'Mis proyectos', 'Subir y analizar', 'Presupuestos', 'Previsiones', 'Análisis de desviaciones', 'Contabilidad de costes y de gestión',
    'Cierre de mes', 'Herramientas de inversión', 'Kit del contador', 'Kit de asesoría', 'Calculadoras', 'Calendario de cumplimiento', 'Estados financieros',
    'Análisis de ratios', 'Flujo de caja y capital circulante', 'Contabilidad y auditoría', 'Detector de señales de alerta', 'Comparación con pares', 'Planificación de escenarios',
    'Análisis de sensibilidad', 'Valoración DCF', 'Evaluación de inversiones', 'Analítica de inversiones', 'Mercados y riesgo', 'Impuesto sobre la renta', 'Declaraciones de GST',
    'Revisor de modelos Excel', 'Laboratorio de datos y código', 'Asistente financiero con IA', 'Estado de los modelos de IA', 'Informes y exportaciones', 'Glosario', 'Autoverificación',
    'Biblioteca de métodos', 'Ajustes',
    'Espacio de trabajo', 'Planificación', 'Análisis', 'Valoración y riesgo', 'Impuestos y cumplimiento', 'Herramientas', 'Referencia',
    'Inicio', 'Subir', 'Menú', 'Buscar', 'Fijados', 'Idioma', 'Enviar comentarios', 'Cerrar sesión', 'Qué es', 'Para qué sirve', 'Acerca de',
    'Todo Finlight en un solo lugar. Toca un recuadro para abrirlo.',
    'Mi dinero', 'Protege tu dinero', 'Resultado final', 'Impuestos en el mundo', 'Planificador de dinero', 'Herramientas de negocio', 'Gráficos y análisis', 'Herramientas de préstamos', 'Ayudas cotidianas', 'Seguros y protección', 'Etapas de la vida', 'Herramientas de contabilidad básica', 'Laboratorio de análisis', 'Herramientas de crecimiento', 'Mis datos en este dispositivo', 'Cuestionario de práctica', 'Registro de dinero', 'Presupuesto vs real', 'Informe mensual', 'Facturas y recordatorios', 'Historial de patrimonio neto', 'Facturas: quién me debe', 'Carpeta fiscal', 'Metas de ahorro', 'Gastos compartidos', 'Hoy',
  ],
  fr: [
    'Vue d’ensemble', 'Tous les outils', 'Mes projets', 'Importer et analyser', 'Budgets', 'Prévisions', 'Analyse des écarts', 'Comptabilité de gestion et des coûts',
    'Clôture mensuelle', 'Outils d’investissement', 'Boîte à outils du comptable', 'Boîte à outils du conseil', 'Calculatrices', 'Calendrier des obligations', 'États financiers',
    'Analyse des ratios', 'Trésorerie et fonds de roulement', 'Comptabilité et audit', 'Détecteur de signaux d’alerte', 'Comparaison avec les pairs', 'Planification de scénarios',
    'Analyse de sensibilité', 'Évaluation DCF', 'Évaluation d’investissements', 'Analyse d’investissements', 'Marchés et risque', 'Impôt sur le revenu', 'Déclarations GST',
    'Vérificateur de modèles Excel', 'Atelier données et code', 'Assistant financier IA', 'État des modèles IA', 'Rapports et exports', 'Glossaire', 'Autovérification',
    'Bibliothèque des méthodes', 'Paramètres',
    'Espace de travail', 'Planification', 'Analyse', 'Évaluation et risque', 'Fiscalité et conformité', 'Outils', 'Référence',
    'Accueil', 'Importer', 'Menu', 'Rechercher', 'Épinglés', 'Langue', 'Envoyer un avis', 'Se déconnecter', 'Ce que c’est', 'À quoi ça sert', 'À propos',
    'Tout Finlight au même endroit. Touchez une vignette pour l’ouvrir.',
    'Mon argent', 'Protégez votre argent', 'Bilan final', 'Impôts dans le monde', "Planificateur d'argent", 'Outils pour entreprise', 'Graphiques et analyses', "Outils d'emprunt", 'Aides du quotidien', 'Assurance et protection', 'Étapes de la vie', 'Outils de tenue de livres', 'Labo d\'analyse', 'Outils de croissance', 'Mes données sur cet appareil', 'Quiz d’entraînement', 'Journal d’argent', 'Budget et réel', 'Rapport mensuel', 'Factures et rappels', 'Historique du patrimoine net', 'Factures : qui me doit', 'Dossier fiscal', "Objectifs d'épargne", 'Dépenses partagées', 'Aujourd\'hui',
  ],
  de: [
    'Übersicht', 'Alle Werkzeuge', 'Meine Projekte', 'Hochladen und analysieren', 'Budgetierung', 'Prognosen', 'Abweichungsanalyse', 'Kosten- und Managementrechnung',
    'Monatsabschluss', 'Anlagewerkzeuge', 'Werkzeugkasten für Buchhalter', 'Beratungswerkzeuge', 'Rechner', 'Fristenkalender', 'Jahresabschluss',
    'Kennzahlenanalyse', 'Cashflow und Working Capital', 'Rechnungswesen und Prüfung', 'Warnsignal-Prüfung', 'Wettbewerbervergleich', 'Szenarioplanung',
    'Sensitivitätsanalyse', 'DCF-Bewertung', 'Investitionsrechnung', 'Anlageanalyse', 'Märkte und Risiko', 'Einkommensteuer', 'GST-Erklärungen',
    'Excel-Modellprüfung', 'Daten- und Code-Labor', 'KI-Finanzassistent', 'Status der KI-Modelle', 'Berichte und Exporte', 'Glossar', 'Selbsttest',
    'Methodenbibliothek', 'Einstellungen',
    'Arbeitsbereich', 'Planung', 'Analyse', 'Bewertung und Risiko', 'Steuern und Compliance', 'Werkzeuge', 'Nachschlagen',
    'Start', 'Hochladen', 'Menü', 'Suchen', 'Angeheftet', 'Sprache', 'Feedback senden', 'Abmelden', 'Was es ist', 'Wozu es dient', 'Über',
    'Alles von Finlight an einem Ort. Tippen Sie auf eine Kachel, um sie zu öffnen.',
    'Mein Geld', 'Geld schützen', 'Fazit', 'Steuern weltweit', 'Geldplaner', 'Geschäftswerkzeuge', 'Diagramme und Einblicke', 'Kredit-Werkzeuge', 'Alltagshelfer', 'Versicherung und Schutz', 'Lebensphasen', 'Buchführungs-Werkzeuge', 'Analyse-Labor', 'Wachstums-Werkzeuge', 'Meine Daten auf diesem Gerät', 'Übungsquiz', 'Geldprotokoll', 'Budget und Ist', 'Monatsbericht', 'Rechnungen und Erinnerungen', 'Vermögensverlauf', 'Rechnungen: wer mir noch zahlt', 'Steuermappe', 'Sparziele', 'Gemeinsame Ausgaben', 'Heute',
  ],
  pt: [
    'Visão geral', 'Todas as ferramentas', 'Meus projetos', 'Enviar e analisar', 'Orçamentos', 'Previsões', 'Análise de variações', 'Contabilidade de custos e gerencial',
    'Fechamento do mês', 'Ferramentas de investimento', 'Kit do contador', 'Kit de consultoria', 'Calculadoras', 'Calendário de obrigações', 'Demonstrações financeiras',
    'Análise de índices', 'Fluxo de caixa e capital de giro', 'Contabilidade e auditoria', 'Detector de sinais de alerta', 'Comparação com pares', 'Planejamento de cenários',
    'Análise de sensibilidade', 'Avaliação por DCF', 'Avaliação de investimentos', 'Análise de investimentos', 'Mercados e risco', 'Imposto de renda', 'Declarações de GST',
    'Verificador de modelos Excel', 'Laboratório de dados e código', 'Assistente financeiro com IA', 'Estado dos modelos de IA', 'Relatórios e exportações', 'Glossário', 'Autoverificação',
    'Biblioteca de métodos', 'Configurações',
    'Área de trabalho', 'Planejamento', 'Análise', 'Avaliação e risco', 'Impostos e conformidade', 'Ferramentas', 'Referência',
    'Início', 'Enviar', 'Menu', 'Buscar', 'Fixados', 'Idioma', 'Enviar comentário', 'Sair', 'O que é', 'Para que serve', 'Sobre',
    'Todo o Finlight em um só lugar. Toque em um bloco para abri-lo.',
    'Meu dinheiro', 'Proteja seu dinheiro', 'Resultado final', 'Impostos pelo mundo', 'Planejador financeiro', 'Ferramentas de negócio', 'Gráficos e análises', 'Ferramentas de empréstimo', 'Ajudas do dia a dia', 'Seguros e proteção', 'Fases da vida', 'Ferramentas de escrituração', 'Laboratório de análise', 'Ferramentas de crescimento', 'Meus dados neste dispositivo', 'Questionário de prática', 'Registro de dinheiro', 'Orçamento vs real', 'Relatório mensal', 'Contas e lembretes', 'Histórico do patrimônio líquido', 'Faturas: quem me deve', 'Pasta de impostos', 'Metas de poupança', 'Despesas compartilhadas', 'Hoje',
  ],
  ar: [
    'نظرة عامة', 'كل الأدوات', 'مشاريعي', 'الرفع والتحليل', 'الموازنة', 'التنبؤ', 'تحليل الانحرافات', 'محاسبة التكاليف والإدارة',
    'إقفال نهاية الشهر', 'أدوات الاستثمار', 'أدوات المحاسب', 'أدوات الاستشارات', 'الآلات الحاسبة', 'تقويم الالتزامات', 'القوائم المالية',
    'تحليل النسب', 'التدفق النقدي ورأس المال العامل', 'المحاسبة والتدقيق', 'كاشف إشارات التحذير', 'المقارنة مع النظراء', 'تخطيط السيناريوهات',
    'تحليل الحساسية', 'التقييم بالتدفقات المخصومة', 'تقييم الاستثمارات', 'تحليلات الاستثمار', 'الأسواق والمخاطر', 'ضريبة الدخل', 'إقرارات ضريبة السلع والخدمات',
    'فاحص نماذج Excel', 'مختبر البيانات والبرمجة', 'المساعد المالي الذكي', 'حالة نماذج الذكاء الاصطناعي', 'التقارير والتصدير', 'المسرد', 'الفحص الذاتي',
    'مكتبة المنهجيات', 'الإعدادات',
    'مساحة العمل', 'التخطيط', 'التحليل', 'التقييم والمخاطر', 'الضرائب والالتزام', 'الأدوات', 'المراجع',
    'الرئيسية', 'رفع', 'القائمة', 'بحث', 'المثبتة', 'اللغة', 'إرسال ملاحظات', 'تسجيل الخروج', 'ما هو', 'لماذا تستخدمه', 'حول',
    'كل أجزاء Finlight في مكان واحد. اضغط على أي مربع لفتحه.',
    'أموالي', 'احمِ أموالك', 'الخلاصة', 'الضرائب حول العالم', 'مخطط المال', 'أدوات الأعمال', 'الرسوم والرؤى', 'أدوات الاقتراض', 'مساعدات يومية', 'التأمين والحماية', 'مراحل الحياة', 'أدوات مسك الدفاتر', 'مختبر التحليل', 'أدوات النمو', 'بياناتي على هذا الجهاز', 'اختبار تدريبي', 'سجل المال', 'الميزانية مقابل الفعلي', 'التقرير الشهري', 'الفواتير والتذكيرات', 'سجل صافي الثروة', 'الفواتير: من يدين لي', 'ملف الضرائب', 'أهداف الادخار', 'المصروفات المشتركة', 'اليوم',
  ],
  zh: [
    '概览', '全部工具', '我的项目', '上传与分析', '预算', '预测', '差异分析', '成本与管理会计',
    '月末结账', '投资工具', '会计师工具箱', '顾问工具箱', '计算器', '合规日历', '财务报表',
    '比率分析', '现金流与营运资金', '会计与审计', '风险信号检测', '同业比较', '情景规划',
    '敏感性分析', 'DCF 估值', '投资评估', '投资分析', '市场与风险', '所得税', 'GST 申报',
    'Excel 模型检查', '数据与代码实验室', 'AI 财务助手', 'AI 模型状态', '报告与导出', '术语表', '自检',
    '方法库', '设置',
    '工作区', '规划', '分析', '估值与风险', '税务与合规', '工具', '参考',
    '首页', '上传', '菜单', '搜索', '已固定', '语言', '发送反馈', '退出登录', '这是什么', '为何使用', '关于',
    'Finlight 的所有功能都在这里。点按一个方块即可打开。',
    '我的财务', '保护你的钱', '最终结果', '各国税务', '理财规划', '商业工具', '图表与洞察', '借贷工具', '日常助手', '保险与保障', '人生阶段', '记账工具', '分析实验室', '增长工具', '我在此设备上的数据', '练习测验', '收支记录', '预算与实际', '月度报告', '账单与提醒', '净资产历史', '发票：谁欠我钱', '税务文件夹', '储蓄目标', '共同开销', '今天',
  ],
  ja: [
    '概要', 'すべてのツール', 'マイプロジェクト', 'アップロードと分析', '予算', '予測', '差異分析', '原価・管理会計',
    '月次決算', '投資ツール', '会計士ツールキット', 'アドバイザリーツールキット', '計算ツール', 'コンプライアンスカレンダー', '財務諸表',
    '比率分析', 'キャッシュフローと運転資本', '会計と監査', '警告サイン検出', '同業他社比較', 'シナリオ計画',
    '感応度分析', 'DCF 評価', '投資評価', '投資分析', '市場とリスク', '所得税', 'GST 申告',
    'Excel モデルチェック', 'データ・コードラボ', 'AI 財務アシスタント', 'AI モデルの状態', 'レポートとエクスポート', '用語集', 'セルフチェック',
    '手法ライブラリ', '設定',
    'ワークスペース', '計画', '分析', '評価とリスク', '税務とコンプライアンス', 'ツール', '参考資料',
    'ホーム', 'アップロード', 'メニュー', '検索', 'ピン留め', '言語', 'フィードバックを送る', 'サインアウト', 'これは何か', '使う理由', '概要について',
    'Finlight のすべてがここに。タイルをタップして開きます。',
    'マイマネー', 'お金を守る', '最終結果', '世界の税金', 'マネープランナー', 'ビジネスツール', 'グラフとインサイト', '借入ツール', '日常のお助け', '保険と保障', 'ライフステージ', '簿記ツール', '分析ラボ', '成長ツール', 'この端末の自分のデータ', '練習クイズ', 'お金の記録', '予算と実績', '月次レポート', '請求書とリマインダー', '純資産の推移', '請求書：誰が未払いか', '税務フォルダ', '貯蓄目標', '割り勘', '今日',
  ],
};

export const TRANSLATIONS = T;

/** The language actually used: the chosen one, or for "auto" the first browser language we support, else English. */
export function resolveLang(choice: string, browser: readonly string[] = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []): Lang {
  const pick = (code: string) => LANGS.find((l) => l.code === code.toLowerCase().split('-')[0]);
  if (choice && choice !== 'auto') return pick(choice) ?? LANGS[0];
  for (const b of browser) { const l = b && pick(b); if (l) return l; }
  return LANGS[0];
}

/** Translate an interface string; anything not in the list stays as written. */
export function translate(code: string, text: string): string {
  if (code === 'en') return text;
  const row = T[code];
  const i = (KEYS as readonly string[]).indexOf(text);
  return row && i >= 0 && row[i] ? row[i] : text;
}
