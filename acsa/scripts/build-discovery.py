#!/usr/bin/env python3
"""Render static, crawler-readable public ACSA pages from an approved catalog snapshot.
Run from any directory: python acsa/scripts/build-discovery.py.
Before refreshing the snapshot, export only public.acsa_catalog_public() metadata.
Never include private content, personal records, prices or authentication tokens.
"""
from pathlib import Path
import json, html, re
from xml.sax.saxutils import escape as xml_escape
from urllib.parse import quote as urlquote

ROOT=Path(__file__).resolve().parents[1]
BASE="https://acsaedu.com.ar"
STAMP="2026-12-17"
AUTHORITY_STAMP="2026-12-18"
ABOUT="/acerca.html"
RESOURCES="/recursos-de-difusion.html"
CHECKLIST="/conocimiento/checklist-elegir-curso.html"
COMPARE="/conocimiento/comparador-cursos.html"
CHOOSE="/conocimiento/elegir-formacion.html"
# Thematic filters are editorial navigation, not admission criteria or a professional recommendation.
COMPARE_GOALS={
    "initial":"Aprender a ayudar / empezar desde cero",
    "clinical":"Atención prehospitalaria y salud",
    "response":"Respuesta operativa y gestión del riesgo",
    "special":"Profundizar según población o contexto",
    "communication":"Comunicaciones e instrucción"
}
COMPARE_GROUPS={
    "rcp":["initial"],"pap":["initial","special"],"pru":["initial","response"],
    "ciencias":["initial","clinical"],"paramedico":["clinical"],"trauma":["clinical","response"],
    "sva":["clinical"],"geriatria":["special"],"obstetricia":["special"],"pediatria":["special"],
    "tecc":["response"],"rescate":["response"],"imv":["response"],
    "deportivo":["special"],"roe":["communication","response"],"instructor":["communication"]
}
INTENT_FAQ=[
    ("¿Qué curso corto de salud puedo hacer si no tengo experiencia?","Para explorar desde cero, compará RCP, DEA y Primeros Auxilios y Primeros Auxilios Psicológicos (12 horas publicadas cada uno), Primer Respondiente Urbano (24 horas) y Fundamentos de Ciencias de la Salud (80 horas). Tienen objetivos distintos: confirmá los requisitos reales y no elijas solo por duración."),
    ("¿Qué estudiar si quiero trabajar en una ambulancia o en emergencias médicas?","Identificá primero el puesto y los requisitos de formación, habilitación y contratación que solicita el empleador. ACSA ofrece capacitación privada, entre otras, Paramédico Profesional, Primer Respondiente Urbano y Radiooperador de Emergencias. Ninguna garantiza un puesto ni reemplaza una tecnicatura oficial o habilitación exigida."),
    ("¿Hay cursos de poca carga horaria para estudiar a distancia mientras trabajo?","El comparador permite filtrar las horas publicadas de los 16 cursos de ACSA y revisar su objetivo. La carga horaria no indica cuántas semanas dura ni que todas las actividades sean virtuales. Confirmá modalidad, plazos y prácticas del programa antes de inscribirte."),
    ("¿Cuál es la diferencia entre primeros auxilios, socorrismo y formación prehospitalaria?","Primeros auxilios se centra en una preparación inicial; el término socorrismo puede abarcar distintos contenidos según la institución. La atención prehospitalaria es un campo más amplio. Compará los temarios y requisitos publicados, sin presuponer equivalencias o permisos de ejercicio.")
]
CATALOG=json.loads((ROOT/"scripts/discovery-catalog.json").read_text())
# Public title context for the account and quotation screens; no prices, private data or enrollment status.
(ROOT/"assets/public-course-labels.mjs").write_text('// Public catalog snapshot: 2026-12-17. Display-only labels; not an admission or pricing check.\nexport const COURSE_LABELS=Object.freeze('+json.dumps({c['id']:c['title'] for c in sorted(CATALOG,key=lambda x:x['id'])},ensure_ascii=False,indent=1)+');\nexport const publicCourseLabel=id=>Object.hasOwn(COURSE_LABELS,id)?COURSE_LABELS[id]:"";\n')
ORG={"@type":"EducationalOrganization","@id":BASE+"/#acsa","name":"Academia de Ciencias de la Salud","alternateName":"ACSA","url":BASE+"/","logo":BASE+"/assets/emblema.svg","description":"Academia privada de capacitación en ciencias de la salud, emergencias y gestión del riesgo."}
# Stable institutional entity; only identifiers and channels already published by ACSA.
ORG.update({"mainEntityOfPage":BASE+ABOUT,"areaServed":{"@type":"Country","name":"Argentina"},
            "contactPoint":{"@type":"ContactPoint","contactType":"información académica e inscripciones",
                            "telephone":"+5492213642475","url":BASE+"/#contacto","availableLanguage":"es"}})
META={
"paramedico":("paramedico-profesional","Estudiá la teoría de Paramédico Profesional online, a tu ritmo: atención prehospitalaria, trauma y traslado sanitario. Confirmá las prácticas supervisadas.","Personas interesadas en la atención prehospitalaria y trabajadores de salud o emergencias que necesitan organizar su estudio en torno a sus horarios.","Conocer la estructura del programa integral antes de elegir una modalidad y consultar los requisitos de práctica."),
"rcp":("rcp-dea-primeros-auxilios","Curso introductorio de primeros auxilios, reanimación cardiopulmonar (RCP), desfibrilador externo automático (DEA) y activación de emergencias.","Docentes, familias, equipos de trabajo y personas que quieren iniciarse en primeros auxilios.","Identificar el recorrido formativo y complementar el estudio con prácticas supervisadas cuando correspondan."),
"trauma":("trauma-prehospitalario","Formación sobre valoración del trauma, hemorragia, shock e integración del transporte sanitario.","Personal de emergencias y estudiantes que buscan profundizar el razonamiento en trauma.","Relacionar la valoración clínica con la coordinación de la atención y el traslado."),
"sva":("soporte-vital-avanzado","Estudio de electrocardiografía, deterioro clínico, reanimación avanzada y seguridad farmacológica.","Personal sanitario y estudiantes con interés en soporte avanzado.","Revisar el temario y los conocimientos previos necesarios junto a la academia."),
"imv":("incidentes-multiples-victimas","Organización, seguridad, clasificación, reevaluación y gestión de recursos ante incidentes con múltiples víctimas.","Equipos de emergencias, defensa civil y personas que desempeñan funciones de coordinación.","Comprender la importancia del trabajo coordinado y de los ejercicios integrados."),
"geriatria":("emergencias-geriatricas","Estudio de valoración, fragilidad, caídas, medicación e integración en emergencias de personas mayores.","Personal sanitario, cuidadores y estudiantes interesados en la atención de adultos mayores.","Consultar los contenidos y elegir la formación conforme al rol y la preparación previa."),
"obstetricia":("emergencias-obstetricas","Formación sobre alarmas maternas, parto no previsto y continuidad de la atención.","Personal de salud y emergencias con interés en situaciones obstétricas.","Comprender el alcance académico y los requisitos de práctica supervisada."),
"pediatria":("emergencias-pediatricas-neonatales","Valoración pediátrica, reanimación, soporte y casos integrados de neonatos y niños.","Personal sanitario y estudiantes interesados en urgencias pediátricas.","Organizar el estudio según el temario y el nivel de experiencia."),
"ciencias":("fundamentos-ciencias-salud","Fundamentos de anatomía, histología, fisiología, fisiopatología, terminología y farmacología.","Personas que desean fortalecer la base teórica antes o durante otras formaciones de salud.","Establecer un recorrido de estudio por los principales fundamentos de las ciencias de la salud."),
"instructor":("instructor-emergencias","Diseño de objetivos, simulación, análisis posterior y microenseñanza para instructores de emergencias.","Instructores y profesionales interesados en mejorar su metodología docente.","Planificar experiencias educativas con objetivos observables y devoluciones estructuradas."),
"tecc":("medicina-tactica-urbana-tecc","Formación privada en el marco civil de emergencias, seguridad sanitaria, trauma, soporte básico y coordinación.","Personal de emergencias, seguridad y otros roles de respuesta que busca formación sanitaria complementaria.","Consultar el enfoque civil del programa, las competencias y los límites de actuación profesional."),
"deportivo":("paramedico-deportivo","Formación en planificación sanitaria deportiva, emergencias cardiovasculares y respiratorias, trauma y ambiente.","Personal sanitario, equipos de eventos deportivos y personas vinculadas a la atención de deportistas.","Relacionar la preparación académica con la planificación y el contexto de los eventos deportivos."),
"pru":("primer-respondiente-urbano","Introducción a seguridad, activación, evaluación inicial, primeros auxilios e integración de la respuesta.","Bomberos, policías, personal de seguridad, choferes y personas interesadas en la respuesta inicial ante emergencias.","Distinguir el aprendizaje inicial de los trayectos profesionales más extensos."),
"pap":("primeros-auxilios-psicologicos","Formación sobre principios, seguridad, escucha, conexión y evaluación en primeros auxilios psicológicos.","Docentes, equipos de respuesta y personas que buscan comprender el acompañamiento inicial.","Reconocer el alcance de una capacitación complementaria, sin reemplazar atención profesional."),
"roe":("radiooperador-emergencias","Formación sobre telecomunicaciones, recepción, despacho, geolocalización y coordinación en emergencias.","Radiooperadores, despachadores, personal de centrales y quienes se interesan por comunicaciones de emergencias.","Conocer los módulos de telecomunicaciones y comunicación operativa sin confundir capacitación con permiso de transmisión."),
"rescate":("rescate-urbano-vehicular","Formación sobre seguridad, roles y coordinación sanitaria en rescate urbano y vehicular.","Bomberos, personal de rescate y emergencias interesado en la coordinación sanitaria.","Consultar la estructura académica y los requisitos de ejercicios supervisados.")
}
# Search titles describe the actual published course, not a claim of remote-only completion.
SEARCH_TITLES={
    "paramedico":"Curso de Paramédico Profesional: teoría online",
    "rcp":"Curso de primeros auxilios, RCP y DEA",
    "trauma":"Curso de trauma prehospitalario",
    "sva":"Curso de soporte vital avanzado (SVA)",
    "imv":"Curso de incidentes con múltiples víctimas",
    "geriatria":"Curso de emergencias geriátricas",
    "obstetricia":"Curso de emergencias obstétricas",
    "pediatria":"Curso de emergencias pediátricas y neonatales",
    "ciencias":"Curso de fundamentos de ciencias de la salud",
    "instructor":"Formación para instructores de emergencias",
    "tecc":"Curso de medicina táctica urbana (TECC)",
    "deportivo":"Curso de Paramédico Deportivo",
    "pru":"Curso de Primer Respondiente Urbano",
    "pap":"Curso de primeros auxilios psicológicos (PAP)",
    "roe":"Curso de Radiooperador de Emergencias",
    "rescate":"Curso de rescate urbano y vehicular",
}
MODALITY_GUIDE="/conocimiento/cursos-online-virtuales.html"
AID_GUIDE="/conocimiento/primeros-auxilios-online.html"
MODALITY_QUESTIONS=[
    ("¿Qué diferencia hay entre estudiar online, virtual y a distancia?","Los tres términos suelen describir el estudio con acceso remoto. Asincrónico significa que no hace falta conectarse simultáneamente para cada actividad teórica. Una formación puede combinar este tipo de cursada con encuentros, evaluaciones o prácticas supervisadas."),
    ("¿Puedo estudiar si trabajo por turnos o vivo en el interior de Argentina?","La teoría de Paramédico Profesional se presenta en modalidad 100% asincrónica, para organizar el estudio desde casa o en tiempos disponibles. Antes de inscribirte, consultá las prácticas, su ubicación y las fechas, además de los requisitos de cada curso."),
    ("¿ACSA ofrece cursos 100% online o 100% virtuales?","La teoría de Paramédico Profesional es 100% asincrónica. No significa que todas sus prácticas ni los 16 programas sean completamente remotos. Confirmá la modalidad, evaluación y requisitos del curso que te interesa."),
    ("¿Qué documentación recibo al terminar?","La certificación de ACSA es privada y depende del cumplimiento de las condiciones vigentes. No equivale a un título oficial ni a una matrícula sanitaria habilitante."),
]
AID_QUESTIONS=[
    ("¿Puedo aprender primeros auxilios online desde cero?","Podés explorar los contenidos introductorios y consultar a ACSA por la modalidad y los requisitos del curso RCP, DEA y Primeros Auxilios. Confirmá también cómo se evalúan y practican las habilidades."),
    ("¿Un curso de RCP virtual reemplaza la práctica?","No. El estudio teórico y los casos simulados son recursos educativos. La adquisición y evaluación de habilidades prácticas requiere entrenamiento adecuado y supervisión según las condiciones del programa."),
    ("¿Qué diferencia hay entre un curso de primeros auxilios y uno de paramédico?","Primeros auxilios es una propuesta introductoria. Primer Respondiente Urbano aborda la respuesta inicial en un contexto más amplio, y Paramédico Profesional ofrece un trayecto privado de atención prehospitalaria con más contenidos y requisitos."),
    ("¿Hay opciones para docentes, clubes, empresas y familias?","El curso de RCP, DEA y Primeros Auxilios está orientado a personas que desean iniciarse. Las organizaciones pueden consultar una propuesta grupal adaptada a su necesidad y a las prácticas correspondientes."),
    ("¿El certificado de primeros auxilios es oficial?","ACSA ofrece capacitación y documentación privada sujeta a las condiciones de aprobación. Consultá si la documentación satisface el requisito de tu organización o actividad; no equivale a habilitación profesional."),
]
HOME_QUESTIONS=[
    ("¿Dónde estudiar paramédico online en Argentina?","ACSA ofrece Paramédico Profesional, una formación privada en atención prehospitalaria. La teoría es 100% asincrónica, con acceso al campus virtual. Confirmá las fechas, ubicación y requisitos de las prácticas supervisadas antes de inscribirte."),
    ("¿Los cursos de salud de ACSA son 100% virtuales o a distancia?","La modalidad depende del curso. En Paramédico Profesional, la teoría es 100% asincrónica. No significa que las prácticas o la evaluación de todos los programas sean completamente virtuales. Consultá el programa elegido."),
    ("¿Dónde puedo hacer un curso de primeros auxilios, RCP y DEA?","ACSA publica una formación introductoria de RCP, DEA y Primeros Auxilios. Está dirigida a quienes buscan prepararse para situaciones cotidianas y laborales. Consultá modalidad, prácticas y requisitos de certificación."),
    ("¿Qué puedo estudiar si me interesan las emergencias médicas pero recién empiezo?","Compará RCP, DEA y Primeros Auxilios, Primer Respondiente Urbano y los fundamentos de ciencias de la salud. Son propuestas con objetivos diferentes. Si buscás un recorrido integral, explorá el temario de Paramédico Profesional y consultá los requisitos de ingreso."),
    ("¿Puedo estudiar desde casa y avanzar a mi ritmo si trabajo por guardias?","La teoría asincrónica de Paramédico Profesional permite organizar tus horarios de estudio. Es importante reservar tiempo para las evaluaciones y confirmar las actividades prácticas y sus fechas."),
    ("¿Hay capacitaciones para bomberos, policías, enfermería y choferes de ambulancia?","El catálogo incluye trayectos de atención prehospitalaria, trauma, respuesta inicial y comunicaciones de emergencia. Compará el contenido con tu rol y los requisitos de tu actividad. Estas capacitaciones no reemplazan una habilitación profesional."),
    ("¿Ofrecen cursos de primeros auxilios para docentes, empresas y clubes?","Las organizaciones pueden consultar una propuesta de capacitación grupal con objetivos, modalidad y requisitos ajustados a sus necesidades. La disponibilidad, fechas y condiciones de práctica se confirman con ACSA."),
    ("¿Puedo hacer un curso online con certificado?","ACSA emite documentación privada de capacitación al cumplir las condiciones académicas y administrativas vigentes. Consultá el alcance y los requisitos de cada curso; no equivale a una carrera oficial o matrícula habilitante."),
    ("¿Cuánto cuesta un curso y se puede pagar en cuotas?","Abrí la ficha de la formación y consultá el arancel vigente con tu cuenta de correo verificada. Si todavía no tenés cuenta, podés consultar a ACSA por WhatsApp sin registrarte. El plan flexible de Paramédico permite consultar opciones por bloques; no todos los planes tienen las mismas condiciones."),
    ("¿Qué diferencia a ACSA de otros cursos virtuales de salud?","El ecosistema combina formación, campus virtual y recursos de aprendizaje como simulación clínica, mentores y biblioteca. Algunas funciones de VR y RA están en validación y su acceso depende del programa, la autorización y el equipo compatible."),
    ("¿Qué es REGISA y sirve para verificar credenciales?","REGISA es una iniciativa privada de registro y evaluación de competencias, con identidad propia. Su etapa inicial contempla consulta de códigos y admisibilidad documental. No constituye matrícula oficial ni autorización sanitaria para ejercer."),
    ("¿Cómo elijo una formación si todavía no sé cuál necesito?","Explorá el catálogo y la herramienta gratuita de orientación académica. Podés comparar temarios sin iniciar sesión y luego consultar la modalidad, las prácticas y el arancel vigente."),
    ("¿Tengo que registrarme para consultar un arancel o pedir información?","La cotización requiere una cuenta con correo verificado. Si creás una desde el módulo de aranceles, al iniciar sesión volvés directamente a la cotización del curso elegido. También podés consultar por WhatsApp desde cada ficha sin registrarte. Solicitar información o consultar un arancel no realiza un cobro."),
]+INTENT_FAQ
COURSE_QUESTIONS={
    "paramedico":("¿Puedo estudiar para ser paramédico desde casa y obtener un título oficial?","Podés organizar la teoría de Paramédico Profesional de forma asincrónica desde tu casa. Confirmá los requisitos de práctica y evaluación. Es una capacitación privada; no equivale a una tecnicatura oficial ni habilita el ejercicio profesional."),
    "rcp":("¿El curso de socorrismo y primeros auxilios incluye RCP y DEA?","La formación publicada de ACSA se denomina RCP, DEA y Primeros Auxilios. Revisá los módulos de reanimación cardiopulmonar y desfibrilador externo automático, y confirmá los requisitos de práctica. No presupongas equivalencia con otras certificaciones de socorrismo."),
    "trauma":("¿Qué curso de trauma prehospitalario puedo hacer si trabajo en una ambulancia?","Atención del Trauma Prehospitalario comprende valoración, trauma, hemorragia, shock y transporte sanitario. Consultá el temario publicado y los requisitos académicos y prácticos según tu experiencia y función."),
    "sva":("¿El curso de soporte vital avanzado es lo mismo que una certificación ACLS?","El programa publicado se denomina Soporte Vital Avanzado. Consultá sus módulos, requisitos y documentación específica. No debe suponerse equivalencia automática con credenciales de terceros ni con una habilitación clínica."),
    "imv":("¿Qué capacitación en múltiples víctimas pueden consultar bomberos y defensa civil?","Gestión de Incidentes con Múltiples Víctimas aborda organización, clasificación, coordinación y recursos. Consultá las actividades supervisadas aplicables a tu rol y las propuestas para equipos."),
    "geriatria":("¿Qué curso de salud puedo explorar si trabajo con adultos mayores?","Emergencias geriátricas se centra en temas como fragilidad, caídas, valoración y emergencias de personas mayores. Consultá requisitos y alcance del programa según tu rol de cuidado o atención."),
    "obstetricia":("¿Hay capacitación sobre emergencias obstétricas para personal de salud?","ACSA publica Emergencias obstétricas, con contenidos de alarmas maternas, parto no previsto y continuidad de la atención. Revisá el programa y los requisitos de práctica supervisada."),
    "pediatria":("¿Dónde encuentro una formación en urgencias infantiles y neonatales?","El catálogo incluye Emergencias pediátricas y neonatales, con contenidos de valoración y soporte. Confirmá el nivel de ingreso y las prácticas; no equivale automáticamente a una certificación externa de RCP pediátrica."),
    "ciencias":("¿Qué estudiar de anatomía y fisiología si recién empiezo en salud?","Fundamentos de ciencias de la salud reúne anatomía, histología, fisiología, fisiopatología y farmacología. Revisá los módulos como posible base para otras formaciones y confirmá los requisitos de cursada."),
    "instructor":("¿Qué curso puedo consultar para mejorar como instructor de emergencias?","Instructor de emergencias: didáctica y simulación se enfoca en objetivos, simulación, análisis posterior y microenseñanza. Consultá los requisitos de ingreso y evaluación antes de inscribirte."),
    "tecc":("¿Hay formación de medicina táctica urbana para personal de seguridad y emergencias?","ACSA publica Medicina Táctica Urbana (TECC), con enfoque de capacitación sanitaria civil. Consultá su programa, requisitos de práctica y alcance; no implica acreditación externa ni autorización profesional."),
    "deportivo":("¿Qué formación puedo consultar para trabajar en la cobertura sanitaria de eventos deportivos?","Paramédico Deportivo aborda planificación y emergencias en contextos deportivos. Consultá los requisitos de ingreso y la práctica correspondiente. Una capacitación privada no autoriza por sí sola a ejercer una función sanitaria."),
    "pru":("¿Qué estudiar para ser primer respondiente o iniciar una capacitación en emergencias?","Primer Respondiente Urbano aborda la respuesta inicial, seguridad, evaluación y primeros auxilios. Compará este contenido con una formación introductoria de RCP y con el programa más amplio de Paramédico Profesional."),
    "pap":("¿Hay cursos de primeros auxilios psicológicos para docentes y equipos de respuesta?","ACSA publica Primeros auxilios psicológicos, formación complementaria sobre escucha y acompañamiento inicial. Confirmá modalidad, requisitos y alcance. No sustituye la atención profesional de salud mental."),
    "roe":("¿Dónde estudiar radiooperador y despacho de emergencias?","ACSA publica Radiooperador de Emergencias, con temas de comunicaciones, recepción, despacho y coordinación. Consultá las condiciones vigentes. La capacitación no sustituye permisos de transmisión o requisitos laborales."),
    "rescate":("¿Qué capacitación de rescate urbano y vehicular pueden consultar bomberos?","El programa publicado aborda la coordinación sanitaria en rescate urbano y vehicular. Consultá los contenidos, el alcance y las prácticas supervisadas antes de elegirlo."),
}
def esc(s):return html.escape(str(s),quote=True)
def schema(obj):return '<script type="application/ld+json">'+json.dumps(obj,ensure_ascii=False).replace("<","\\u003c")+'</script>'
def head(title,desc,path,image="assets/hero.webp",structured=None):
    url=BASE+path
    return f'''<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#062544"><title>{esc(title)}</title><meta name="description" content="{esc(desc)}"><link rel="canonical" href="{url}"><meta property="og:type" content="website"><meta property="og:locale" content="es_AR"><meta property="og:site_name" content="ACSA"><meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{BASE}/{image}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/emblema.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/discovery.css?v=1"><link rel="stylesheet" href="/assets/metrics.css?v=3">{"<link rel=stylesheet href=/assets/authority.css?v=1>" if path in (ABOUT,RESOURCES,CHECKLIST) else ""}{"<link rel=stylesheet href=/assets/compare-courses.css?v=1>" if path == COMPARE else ""}{"<link rel=stylesheet href=/assets/conversion-public.css?v=1>" if path.startswith("/formaciones/") and path.endswith(".html") else ""}<script type="module" src="/assets/metrics.js?v=5"></script>{schema(structured) if structured else ""}</head>'''
def header():
    return '''<body class="discovery"><header class="discovery-header"><div class="discovery-wrap"><a href="/" aria-label="ACSA Inicio"><img class="discovery-logo" src="/assets/logo-animated.svg?v=17" width="680" height="132" alt="ACSA Academia de Ciencias de la Salud"></a><nav class="discovery-nav" aria-label="Principal"><a href="/formaciones/">Formaciones</a><a href="/conocimiento/">Centro de conocimiento</a><a href="/ecosistema.html">Ecosistema</a><a href="/regisa/">REGISA</a><a href="/alumno.html">Mi campus</a></nav></div></header>'''
def footer():
    return '''<footer class="disc-footer"><div class="discovery-wrap"><span>ACSA · Conocimiento, vocación y excelencia profesional.</span><span><a href="/#contacto">Contacto institucional</a> · <a href="/programas.html">Catálogo vigente</a> · <a href="/acerca.html">Acerca de ACSA</a> · <a href="/recursos-de-difusion.html">Recursos para compartir</a></span></div></footer></body></html>'''
def section(content,extra=""):return f'<section class="disc-section {extra}"><div class="discovery-wrap">{content}</div></section>'
def button(link,label,secondary=False):return f'<a class="disc-button{" secondary" if secondary else ""}" href="{esc(link)}">{esc(label)}</a>'
def card(title,desc,link,label="Conocer más",image=None):
    img=f'<img src="/{esc(image)}" alt="" width="640" height="400" loading="lazy" decoding="async">' if image else ""
    return f'<article class="disc-card">{img}<h3>{esc(title)}</h3><p>{esc(desc)}</p><a class="disc-link" href="{esc(link)}">{esc(label)} →</a></article>'
def hero(title,desc,kicker=None,image=None,extra=""):
    pic=f'<img src="/{esc(image)}" alt="Imagen ilustrativa de formación ACSA" width="640" height="400" fetchpriority="high">' if image else ""
    return f'<section class="disc-hero"><div class="discovery-wrap{" disc-split" if pic else ""}"><div>{f"<div class=disc-kicker>{esc(kicker)}</div>" if kicker else ""}<h1>{esc(title)}</h1><p>{esc(desc)}</p>{extra}</div>{pic}</div></section>'
def page(path,title,desc,body,image="assets/hero.webp",structured=None):
    file=ROOT/(path.lstrip("/")+"index.html" if path.endswith("/") else path.lstrip("/"))
    file.parent.mkdir(parents=True,exist_ok=True)
    is_course=path.startswith("/formaciones/") and path.endswith(".html")
    header_html=header().replace('class="discovery"','class="discovery course-conversion"',1) if is_course else header()
    file.write_text(head(title,desc,path,image,structured)+header_html+"<main>"+body+"</main>"+footer()+"\n")
def course_url(id):return "/formaciones/"+META[id][0]+".html"
def consult_url(title):
    return "https://wa.me/5492213642475?text="+urlquote("Hola, quisiera consultar el arancel, la modalidad y los requisitos de inscripción sobre "+title+" de ACSA. Gracias.",safe="")
def enrollment_steps():
    return '<ol class="disc-list"><li><strong>Elegí una formación.</strong> Revisá el temario, la modalidad y las prácticas.</li><li><strong>Consultá el arancel.</strong> Ingresá o creá una cuenta con correo verificado; conservarás el curso seleccionado. Consultar no crea una inscripción ni un cobro.</li><li><strong>Solicitá la inscripción.</strong> Completá tu perfil, elegí el arancel aprobado y verificá qué concepto se paga hoy, cuándo vencen las cuotas y qué incluye la GDA.</li><li><strong>Confirmá el pago en Mercado Pago.</strong> No repitas un pago pendiente. Revisá la acreditación y el estado de tu acceso en Mi campus.</li></ol>'
def bread(items):
    return {"@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":BASE+p} for i,(n,p) in enumerate(items)]}
def faq(items):
    return '<div class="disc-faq">'+''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q,a in items)+'</div>'
def faq_schema(items):
    return {"@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in items]}
def list_grid(cards):return '<div class="disc-grid">'+''.join(cards)+'</div>'

ids={c["id"] for c in CATALOG}
assert ids==set(META)==set(COMPARE_GROUPS) and len(CATALOG)==16, "update metadata only for published courses"
assert all(set(groups)<=set(COMPARE_GOALS) for groups in COMPARE_GROUPS.values())
assert all(c["units"]==len(c["modules"]) and c["hours"]>0 for c in CATALOG)
courses=sorted(CATALOG,key=lambda c:(c["id"]!="paramedico", c["title"].casefold()))
for c in courses:
    id=c["id"]; slug,desc,audience,goal=META[id]; path=course_url(id)
    hours=f"{c['hours']:,}".replace(",","."); title=c["title"]; image=f"assets/courses/{id}.webp"
    assert (ROOT/image).is_file()
    course={"@type":"Course","@id":BASE+path+"#course","name":title,"description":desc,"url":BASE+path,"provider":{"@id":ORG["@id"]},"inLanguage":"es-AR"}
    qs=[("¿Cuál es la carga horaria y el temario?",f"El catálogo público consultado el 17/12/2026 registra {hours} horas y {c['units']} módulos. Consultá el programa institucional vigente para confirmar cambios."),
        ("¿Qué validez tiene la certificación?","Es una capacitación privada; no equivale a un título ni matrícula oficial habilitante. Los requisitos de certificación y de prácticas se confirman con ACSA."),
        ("¿Cómo consulto modalidad, requisitos y aranceles?","El programa institucional y la página de aranceles informan las condiciones vigentes. El acceso académico requiere cuenta y autorización.")]
    qs.append(COURSE_QUESTIONS[id])
    if id=="paramedico":
        qs+=MODALITY_QUESTIONS[1:3]
    elif id=="rcp":
        qs+=AID_QUESTIONS[:3]
    else:
        qs.append(("¿Puedo cursar esta formación online, virtual o a distancia?","Consultá las modalidades disponibles y los requisitos de práctica y evaluación del programa vigente antes de inscribirte. El campus virtual es un recurso académico; no implica que toda la formación sea remota."))
    tariff="/aranceles.html?course="+id
    whatsapp=consult_url(title)
    body=hero(title,desc,"Formación ACSA",image,f'<div class="disc-facts"><span>{hours} horas</span><span>{c["units"]} módulos</span></div><div class="disc-actions">'+button(tariff,"Consultar arancel e inscripción")+button(whatsapp,"Preguntar por WhatsApp",True)+'</div><p class="disc-quote-note">Para consultar el arancel necesitás una cuenta con correo verificado. Si preferís, preguntá por este curso sin registrarte.</p><p><a href="#como-inscribirme">Cómo funciona la inscripción</a> · <a href="/programas.html#'+esc(id)+'">Ver programa vigente</a></p>')
    body+=section(f'<p class="disc-breadcrumb"><a href="/">Inicio</a> / <a href="/formaciones/">Formaciones</a> / {esc(title)}</p><h2>¿A quién está dirigida?</h2><p>{esc(audience)}</p><h2>Qué podrás explorar</h2><p>{esc(goal)}</p><h2>Temario publicado</h2><ol class="disc-list">'+''.join('<li>'+esc(m['title'])+'</li>' for m in c['modules'])+'</ol><p>Fuente: catálogo académico público de ACSA, consultado el 17 de diciembre de 2026. Los módulos y horarios pueden actualizarse.</p><p class="disc-notice">La capacitación privada no otorga habilitación profesional. Consultá la modalidad y las prácticas aplicables a tu formación.</p>')
    if id=="paramedico":body+=section('<h2>¿Trabajás por turnos?</h2><p>La propuesta contempla estudio teórico asincrónico y prácticas supervisadas sujetas a confirmación institucional. Consultá las opciones del plan flexible por bloques y los requisitos antes de inscribirte.</p><div class="disc-actions">'+button("/flexible.html","Consultar plan flexible")+button("/conocimiento/estudiar-con-guardias.html","Organizar mi estudio",True)+'</div>')
    if id=="rcp":body+=section('<h2>¿Buscás primeros auxilios online o un curso de RCP virtual?</h2><p>Compará los contenidos, la modalidad, las prácticas y las condiciones de certificación antes de elegir. Esta formación introductoria está destinada a diferentes ámbitos cotidianos y laborales.</p>'+button(AID_GUIDE,"Guía para elegir un curso de primeros auxilios"))
    if id=="pru":body+=section('<h2>Primeros auxilios y respuesta inicial</h2><p>Compará este trayecto con el curso introductorio de RCP, DEA y Primeros Auxilios y con la formación de Paramédico Profesional, según tu objetivo.</p>'+button(AID_GUIDE,"Comparar opciones de formación"))
    body+=section('<p>¿Necesitás estudiar desde casa o trabajar con horarios rotativos? <a href="'+MODALITY_GUIDE+'">Compará las modalidades online, virtual y a distancia</a>.</p>')
    if id=="roe":body+=section('<h2>Recursos del trayecto</h2><p>Explorá la planificación y los enlaces académicos disponibles en la página específica de radiooperador.</p>'+button("/radiooperador.html","Conocer el trayecto",True))
    body+=section('<div id="como-inscribirme"><h2>Cómo inscribirte en '+esc(title)+'</h2>'+enrollment_steps()+'<p class="disc-notice">La cotización no reserva cupos ni realiza cobros. Confirmá los requisitos de ingreso y prácticas antes de solicitar la inscripción. La certificación es privada.</p><div class="disc-actions">'+button(tariff,"Consultar arancel de este curso")+button(whatsapp,"Preguntar por WhatsApp",True)+'</div></div>')
    body+=section('<h2>Preguntas frecuentes</h2>'+faq(qs))+section('<h2>Seguí explorando</h2>'+list_grid([card("Ecosistema tecnológico","Conocé la propuesta de simulación, mentores y recursos de estudio.","/ecosistema.html"),card("Centro de conocimiento","Orientate antes de decidir qué estudiar.","/conocimiento/"),card("Otras formaciones","Compará programas y duración.","/formaciones/")]))
    body+='<aside class="course-mobile-actions" aria-label="Acciones para esta formación">'+button(tariff,"Consultar arancel")+button(whatsapp,"WhatsApp",True)+'</aside>'
    page(path,f"{SEARCH_TITLES[id]} | ACSA",desc,body,image,{"@context":"https://schema.org","@graph":[ORG,course,bread([("ACSA","/"),("Formaciones","/formaciones/"),(title,path)]),faq_schema(qs)]})

body=hero("Cursos de salud, primeros auxilios y emergencias","Explorá las capacitaciones privadas de ACSA en Argentina. Compará contenidos, carga horaria y opciones de cursada, incluyendo estudio teórico online y asincrónico según cada programa.","Catálogo académico")
body+=section('<h2>¿Qué necesitás aprender?</h2>'+list_grid([card("Estudiar online, virtual o a distancia","Compará modalidades, prácticas y formas de organizarte.",MODALITY_GUIDE,"Ver guía de modalidades"),card("Primeros auxilios, RCP y DEA","Elegí un curso según tus necesidades, desde el ámbito familiar al laboral.",AID_GUIDE,"Ver guía de primeros auxilios"),card("Paramédico Profesional","Conocé la teoría online, el plan académico y los requisitos de práctica.",course_url("paramedico"),"Ver programa")]))
body+=section('<h2>Compará opciones por objetivo y carga horaria</h2><p>Si todavía no sabés qué estudiar, filtrá los programas por tema y horas publicadas sin iniciar sesión. Las horas no equivalen a duración calendario.</p>'+button(COMPARE,"Comparar los 16 cursos")+button(CHOOSE,"Elegir según mi objetivo",True))
body+=section('<h2>16 formaciones publicadas</h2><p>La información curricular procede del catálogo institucional del 17/12/2026. Consultá el programa vigente y las condiciones de inscripción antes de decidir.</p>'+list_grid([card(c["title"],f'{c["hours"]} h · {c["units"]} módulos. '+META[c["id"]][1],course_url(c["id"]),"Ver temario",f'assets/courses/{c["id"]}.webp') for c in courses]))
body+=section('<p class="disc-notice">Todas las propuestas son capacitaciones privadas. No equivalen a carreras oficiales ni matrículas sanitarias. Las prácticas requieren confirmación institucional.</p>'+button("/conocimiento/elegir-formacion.html","¿Qué formación me conviene?",True))
body+=section('<div id="como-inscribirme"><h2>Cómo funciona la inscripción en ACSA</h2>'+enrollment_steps()+'<div class="disc-actions">'+button("/aranceles.html","Consultar aranceles con mi cuenta")+button("/conocimiento/comparador-cursos.html","Comparar cursos",True)+'</div><p>Para una consulta sin registro, abrí la ficha de la formación y usá el enlace de WhatsApp. Si ya tenés una solicitud o un pago anterior, verificalo en <a href="/alumno.html">Mi campus</a>.</p></div>')
page("/formaciones/","Cursos de salud, primeros auxilios y emergencias | ACSA","Compará 16 cursos privados en Argentina: paramédico, RCP y DEA, trauma, salud y radiooperador. Consultá opciones online, virtuales y requisitos de práctica.",body,structured={"@context":"https://schema.org","@graph":[ORG,{"@type":"ItemList","itemListElement":[{"@type":"ListItem","position":i+1,"url":BASE+course_url(c["id"]),"name":c["title"]} for i,c in enumerate(courses)]}]})

# Public knowledge pages deliberately distinguish educational guidance from clinical advice.
articles=[
("checklist-elegir-curso","Cómo elegir un curso de salud: 7 preguntas antes de inscribirte","Una lista de verificación para comparar cursos online, presenciales o híbridos de salud, primeros auxilios y emergencias en Argentina.",
[
("1. ¿Qué quiero aprender y para qué?","Definí si necesitás nociones iniciales, actualización para un rol que ya desempeñás o una formación más amplia. Compará el objetivo declarado con el puesto o actividad que te interesa."),
("2. ¿Qué temario y carga horaria se publican?","Solicitá el plan completo, cantidad de módulos y distinción entre horas reloj y horas cátedra. No evalúes una propuesta solamente por su nombre o cantidad de horas."),
("3. ¿Qué parte es virtual, asincrónica o presencial?","Pedí que se especifique qué actividades tienen fecha u horario y dónde se realizan las prácticas. Calculá los traslados y el tiempo real que necesitás reservar."),
("4. ¿Cómo se enseñan y evalúan las habilidades prácticas?","Consultá recursos, supervisión, criterios de aprobación, actividades obligatorias y opciones de recuperación. Una simulación o un material online complementan, no sustituyen por sí solos el aprendizaje práctico."),
("5. ¿Cuáles son los requisitos de ingreso?","Verificá qué documentación, estudios o experiencia previa exige el programa. Si ya trabajás en salud o emergencias, confirmá qué alcance tiene la capacitación dentro de tu rol."),
("6. ¿Qué certificación se entrega y cómo se verifica?","Pedí información precisa sobre emisor, condiciones de emisión y alcance. En una capacitación privada no presupongas título oficial, matrícula sanitaria ni permiso de ejercicio."),
("7. ¿Cuáles son los costos y condiciones completas?","Antes de pagar, solicitá por escrito inscripción, cuotas, vencimientos, costos documentales si corresponden, políticas de cancelación y condiciones de acceso. Compará lo que incluye cada plan, no solo la primera cuota.")],
[("RCP, DEA y Primeros Auxilios","rcp"),("Primer Respondiente Urbano","pru"),("Paramédico Profesional","paramedico")]),
("cursos-online-virtuales","Cursos de salud online, virtuales y a distancia: cómo elegir","¿Buscás estudiar salud o emergencias desde casa? Compará la cursada teórica asincrónica, las prácticas y la certificación antes de inscribirte.",
[
("Qué significa cursar online o a distancia","Si buscás capacitación virtual en Argentina, diferenciá el lugar de estudio del horario. Una clase online puede requerir conexión en vivo; el estudio asincrónico permite acceder a los contenidos teóricos en momentos disponibles. Revisá si hay plazos de evaluación y qué actividades requieren asistencia."),
("Estudiar desde casa cuando trabajás por turnos","Si sos bombero, policía, enfermero, chofer de ambulancia, trabajador de seguridad o vivís lejos de un centro de formación, compará primero la flexibilidad real. En Paramédico Profesional, ACSA presenta la teoría como 100% asincrónica en su campus virtual, con prácticas supervisadas sujetas a confirmación. La cursada no promete que puedas obtener una certificación prescindiendo de práctica."),
("Elegí según lo que querés conseguir","Para empezar, explorá RCP, DEA y Primeros Auxilios o Primer Respondiente Urbano. Para profundizar en atención prehospitalaria, revisá Paramédico Profesional, trauma o soporte vital. Si te interesan las comunicaciones, consultá Radiooperador de Emergencias; si querés reforzar tu base, compará los fundamentos de ciencias de la salud."),
("Antes de pagar o anotarte","Pedí el temario, la carga horaria, el calendario de prácticas, las condiciones de evaluación y el arancel vigente. Si buscás un curso sin horarios fijos, preguntá qué partes son asincrónicas. Confirmá qué documentación privada se entrega y su alcance. ACSA no ofrece matrícula oficial por el solo hecho de cursar.")],
[("Paramédico Profesional","paramedico"),("Fundamentos de ciencias de la salud","ciencias"),("Radiooperador de Emergencias","roe")]),
("primeros-auxilios-online","Curso de primeros auxilios online: RCP, DEA y opciones de formación","¿Querés aprender primeros auxilios desde cero? Compará cursos de RCP y DEA, Primer Respondiente Urbano y formación prehospitalaria según tu objetivo.",
[
("Primeros auxilios para el hogar, la escuela y el trabajo","Si te interesa capacitarte por primera vez, revisá los temarios de RCP, DEA y Primeros Auxilios. Esta propuesta aborda la reanimación cardiopulmonar, el uso del desfibrilador y contenidos introductorios de respuesta. Si trabajás en un club, una escuela o una empresa, consultá además las necesidades específicas de tu organización."),
("¿Curso de primeros auxilios 100% online o virtual?","Al comparar ofertas a distancia, preguntá cómo se estudia la teoría, qué habilidades deben practicarse, cómo se realiza la evaluación y qué documentación se entrega. El contenido virtual puede facilitar el aprendizaje, pero no reemplaza la práctica supervisada de habilidades. Confirmá con ACSA la modalidad vigente y los requisitos de la formación concreta."),
("Qué recorrido elegir según tu objetivo","Si buscás una introducción, compará Primeros Auxilios con Primer Respondiente Urbano. Si ya trabajás en emergencias o querés un recorrido mucho más amplio, explorá Paramédico Profesional y sus requisitos. Los Primeros Auxilios Psicológicos constituyen una formación complementaria específica sobre el acompañamiento inicial, distinta de RCP."),
("Elegí según dónde querés aplicar lo aprendido","En el hogar o la escuela, consultá contenidos básicos y prácticas adecuadas a las personas a cargo; en un club, además, revisá la preparación según las actividades deportivas. Para seguridad, bomberos o equipos de trabajo, compará Primer Respondiente Urbano y propuestas grupales, definiendo primero los roles de cada integrante. La capacitación no sustituye los protocolos y requisitos de la organización."),
("Qué verificar antes de inscribirte","Consultá los módulos, las prácticas y las condiciones de aprobación. No confundas un certificado privado de capacitación con una carrera oficial o matrícula habilitante. Para una capacitación solicitada por el trabajo, verificá primero los requisitos de la institución que la solicita.")],
[("RCP, DEA y Primeros Auxilios","rcp"),("Primer Respondiente Urbano","pru"),("Primeros Auxilios Psicológicos","pap"),("Paramédico Profesional","paramedico")]),
("elegir-formacion","¿Qué estudiar si te interesan las emergencias médicas?","Orientación para quienes todavía no saben qué estudiar: desde primeros auxilios y cursos cortos de salud hasta atención prehospitalaria, comunicaciones y actualización.",
[
("Empezar por el objetivo","Antes de comparar programas, preguntate qué necesitás resolver: aprender habilidades iniciales, reforzar una función que ya desempeñás o cursar un trayecto más amplio. Una persona que quiere ayudar en el ámbito cotidiano no necesariamente necesita el mismo recorrido que alguien que trabaja en una central de despacho."),
("Comparar tres tipos de recorrido","Una capacitación de primeros auxilios o primer respondiente permite acercarse a contenidos introductorios. Paramédico Profesional ofrece un plan privado mucho más amplio. Los cursos de trauma, comunicaciones, pediatría o didáctica permiten profundizar áreas concretas según la preparación previa."),
("Verificar antes de inscribirte","Leé el temario, la modalidad, las horas, los requisitos de práctica y la documentación que se entrega. Pedí por escrito las condiciones aplicables a tu caso. Una capacitación privada no reemplaza un título oficial ni una matrícula habilitante; si buscás una carrera oficial, consultá la autoridad educativa correspondiente."),
("¿Querés trabajar en una ambulancia o en un servicio de emergencias?","Antes de elegir un curso, averiguá qué puesto concreto te interesa: conducción, comunicaciones, apoyo, asistencia sanitaria u otro. Pedí al empleador o institución los requisitos de estudios formales, experiencia, habilitaciones y prácticas. Una capacitación privada puede complementar tu preparación, pero no garantiza empleo ni habilita a ejercer."),
("¿Venís de otro rubro o no tenés experiencia en salud?","Si te interesa aprender por vocación o iniciar un recorrido, compará un curso introductorio con fundamentos de ciencias de la salud. Si tu objetivo requiere un título oficial, verificá el trayecto formal correspondiente antes de comprometerte con una capacitación privada."),
("Tu siguiente paso","Elegí dos formaciones relacionadas con tu objetivo, compará sus módulos, carga horaria y modalidad. Consultá a ACSA por los requisitos vigentes y, si corresponde, a la institución que exige la formación.")],
[("Primer Respondiente Urbano","pru"),("Paramédico Profesional","paramedico"),("RCP, DEA y Primeros Auxilios","rcp")]),
("estudiar-con-guardias","Cómo estudiar emergencias si trabajás con guardias o turnos rotativos","Ideas para organizar una cursada asincrónica y aprovechar los recursos de estudio sin descuidar descanso ni prácticas.",
[
("Armá una semana que se adapte a tu guardia","En lugar de imponerte un horario fijo todos los días, identificá tus ventanas de estudio disponibles. Reservá sesiones que no interfieran con las tareas del turno, el descanso ni la conducción. Si tu turno cambia, mové las sesiones en lugar de abandonar el módulo."),
("Una sesión, un objetivo","Elegí un tema acotado; leé el material, anotá una pregunta y al final explicá con tus palabras qué comprendiste. La siguiente sesión puede empezar por esa pregunta. Esta estructura te ayuda a identificar qué temas necesitan repaso."),
("Combiná formatos","Usá la lectura, las fichas y las muestras de audio como formatos complementarios. Los audios son útiles en momentos seguros en los que puedas prestar atención; no reemplazan el material ni las actividades prácticas."),
("Separá estudio de práctica","Una cursada teórica asincrónica no vuelve virtual toda práctica. Confirmá con la academia cuándo se realizan las actividades supervisadas y qué condiciones tiene la evaluación. Consultá también el plan de pagos vigente y la modalidad flexible antes de comprometerte.")],
[("Paramédico Profesional","paramedico"),("Fundamentos de ciencias de la salud","ciencias"),("Radiooperador de Emergencias","roe")]),
("certificacion-privada","Cómo interpretar y verificar una certificación privada de salud","Qué información revisar en un certificado de capacitación, qué verifica un código y qué no acredita por sí solo.",
[
("Identificá el documento","Comprobá quién emite, qué programa se declara, si figuran las fechas y las condiciones de emisión. No des por equivalentes documentos con nombres similares, especialmente cuando la persona busca cumplir exigencias laborales."),
("Verificación no es habilitación","Una respuesta positiva del verificador institucional permite comprobar la existencia o vigencia de un registro dentro de su alcance. No demuestra por sí sola identidad del portador, autorización para ejercer ni una matrícula de una autoridad pública."),
("El alcance de REGISA","REGISA es una iniciativa privada de registro institucional y evaluación de competencias. Su etapa inicial incluye consulta de códigos, presentación de antecedentes y revisión de admisibilidad; la evaluación y la comercialización requieren validaciones posteriores. No es un colegio de ley ni una autoridad sanitaria."),
("Protegé tus documentos","Usá el portal oficial y evitá publicar información personal o documentos de terceros. Si un registro no aparece, consultá al emisor antes de sacar conclusiones. Si buscás un título oficial, verificá sus requisitos con la autoridad correspondiente.")],
[]),
("simulacion-clinica-aprendizaje","Qué aporta la simulación clínica al aprendizaje prehospitalario","Cómo entender los casos simulados, la tutoría y la revisión de decisiones dentro de la formación.",
[
("Practicar sin confundir simulación con atención real","Un caso educativo construye un escenario y permite examinar el razonamiento del participante. No debe utilizarse como indicación para atender a una persona real ni sustituir la supervisión docente."),
("Del escenario a la reflexión","Una sesión puede comenzar con un objetivo y roles claros, seguir con la resolución del caso y finalizar analizando qué información faltaba, cómo se comunicaron las decisiones y qué habría que repasar. El objetivo no es memorizar una respuesta aislada, sino fundamentar el proceso."),
("Realidad virtual y aumentada","ACSA trabaja en simulación con interfaces inmersivas, mentores virtuales Apollo y Sophia y el paciente virtual Daniel. El acceso depende de la autorización académica, del estado de validación y de la compatibilidad del equipo. Algunas experiencias permanecen en piloto."),
("Qué preguntar al elegir un curso","Consultá qué simulaciones están habilitadas, cuál es su objetivo, cómo se realiza la devolución docente y qué prácticas presenciales se requieren. La tecnología complementa la formación; no equivale por sí sola a una acreditación práctica.")],
[("Paramédico Profesional","paramedico"),("Instructor de emergencias","instructor")])
]
article_cards=[]
for slug,title,desc,sections,links in articles:
    path=f"/conocimiento/{slug}.html"
    article_cards.append(card(title,desc,path,"Leer guía"))
    content=hero(title,desc,"Orientación académica ACSA")
    date_published=AUTHORITY_STAMP if slug=="checklist-elegir-curso" else STAMP
    content+=section('<p class="disc-breadcrumb"><a href="/">Inicio</a> / <a href="/conocimiento/">Centro de conocimiento</a></p><p>Autoría institucional: <a href="/acerca.html">ACSA · Academia de Ciencias de la Salud</a> · Actualizado el 18/12/2026. Orientación académica; no constituye asesoramiento para atender pacientes.</p>' +''.join(f'<h2>{esc(h)}</h2><p>{esc(p)}</p>' for h,p in sections))
    if slug=="elegir-formacion":
        role_rows=[
            ("Quiero aprender a ayudar en casa, escuela o trabajo",["rcp","pap"],"Objetivos iniciales: no son equivalentes entre sí."),
            ("Quiero prepararme para una primera respuesta",["pru","rcp"],"Consultá práctica supervisada y alcance del rol."),
            ("Me interesa estudiar salud desde cero",["ciencias","paramedico"],"Compará base científica y recorrido integral. Confirmá requisitos de ingreso."),
            ("Ya trabajo en salud o emergencias",["trauma","sva","imv"],"Revisá la formación previa y las competencias necesarias."),
            ("Trabajo con niños, adultos mayores o deportes",["pediatria","geriatria","deportivo"],"Consultá requisitos según el ámbito, no son cursos básicos por defecto."),
            ("Me interesan las comunicaciones y la coordinación",["roe","imv","instructor"],"Revisá los objetivos del puesto; instrucción y despacho no son lo mismo.")
        ]
        names={c["id"]:c["title"] for c in courses}
        content+=section('<h2>Rutas para explorar según tu objetivo</h2><div class="disc-grid">'+''.join('<article class="disc-card"><h3>'+esc(role)+'</h3><p>'+esc(note)+'</p><ul class="disc-list">'+''.join('<li><a href="'+course_url(i)+'">'+esc(names[i])+'</a></li>' for i in options)+'</ul></article>' for role,options,note in role_rows)+'</div><div class="disc-actions">'+button(COMPARE,"Comparar las 16 formaciones")+button("/conocimiento/orientacion.html","Hacer orientación académica",True)+'</div>')
    if slug=="checklist-elegir-curso":
        content+=section('<h2>Tu lista para comparar opciones</h2><p>Marcá cada punto cuando tengas una respuesta clara. La lista funciona en tu navegador; no envía respuestas ni datos personales.</p><div class="authority-checklist">'+''.join(f'<label><input type="checkbox"> {esc(h)}</label>' for h,_ in sections)+'</div><div class="disc-actions"><button type="button" class="disc-button secondary" id="print-checklist">Imprimir o guardar como PDF</button>'+button("/conocimiento/orientacion.html","Explorar opciones de formación")+'</div><script defer src="/assets/authority.js?v=1"></script>')
    if links:content+=section('<h2>Formaciones relacionadas</h2>'+list_grid([card(n,META[i][1],course_url(i),"Ver programa") for n,i in links]))
    if slug=="certificacion-privada":content+=section('<h2>Consultas y verificación institucional</h2><div class="disc-actions">'+button("/regisa/","Conocer REGISA")+button("/regisa/reglamento.html","Leer reglamento",True)+button("/gda-verificar.html","Verificar GDA",True)+'</div>')
    if slug=="simulacion-clinica-aprendizaje":content+=section('<h2>Explorá el ecosistema</h2>'+button("/ecosistema.html","Conocer ACSA XR y mentores"))
    extra_faq=MODALITY_QUESTIONS if slug=="cursos-online-virtuales" else AID_QUESTIONS if slug=="primeros-auxilios-online" else [
        ("¿Cómo comparo cursos de salud virtuales y presenciales?","Compará objetivos, módulos, horas, formas de evaluación y práctica supervisada, además del arancel completo y la documentación que se entrega."),
        ("¿Un certificado privado es igual a un título oficial?","No. Consultá quién emite el certificado y las condiciones; una capacitación privada no equivale a una titulación oficial ni a una matrícula sanitaria habilitante."),
        ("¿Puedo compartir esta lista con mi equipo?","Sí. Es un recurso público de orientación académica de ACSA. Podés compartir su enlace o guardar una copia para comparar propuestas.")
    ] if slug=="checklist-elegir-curso" else INTENT_FAQ if slug=="elegir-formacion" else []
    if extra_faq:content+=section('<h2>Preguntas frecuentes</h2>'+faq(extra_faq))
    if slug=="cursos-online-virtuales":content+=section(button(AID_GUIDE,"Elegir un curso de primeros auxilios",True)+button("/conocimiento/estudiar-con-guardias.html","Organizar el estudio con guardias",True))
    if slug=="primeros-auxilios-online":content+=section(button(MODALITY_GUIDE,"Comparar modalidades",True)+button("/instituciones.html","Consultar capacitación grupal",True)+button(COMPARE,"Comparar por carga horaria",True))
    content+=section(button("/conocimiento/","Volver al centro de conocimiento",True))
    page(path,title+" | ACSA",desc,content,image="assets/difusion/elegir-curso.jpg" if slug=="checklist-elegir-curso" else "assets/hero.webp",structured={"@context":"https://schema.org","@graph":[ORG,{"@type":"Article","headline":title,"description":desc,"author":{"@id":ORG["@id"]},"publisher":{"@id":ORG["@id"]},"datePublished":date_published,"dateModified":AUTHORITY_STAMP,"mainEntityOfPage":BASE+path},bread([("ACSA","/"),("Centro de conocimiento","/conocimiento/"),(title,path)])]+([faq_schema(extra_faq)] if extra_faq else [])})

qs=[("¿Puedo explorar una formación sin conocer ACSA?","Sí. El catálogo público contiene temarios, cargas horarias y enlaces al programa institucional vigente. Para ingresar a los contenidos privados necesitás acceso autorizado."),
("¿La formación es oficial?","ACSA ofrece capacitaciones privadas. No equivalen a una titulación oficial ni habilitan el ejercicio sanitario."),
("¿Puedo estudiar desde otra provincia?","Podés explorar las modalidades teóricas y remotas disponibles. Las prácticas, requisitos y condiciones se deben confirmar con ACSA."),
("¿El simulador reemplaza las prácticas?","No. Es un recurso académico complementario, con acceso y funciones sujetos a validación y compatibilidad.")]
body=hero("Centro de conocimiento en emergencias y salud","Orientate, explorá herramientas educativas y encontrá la formación adecuada antes de inscribirte.")
body+=section('<h2>Guías para decidir y aprender</h2>'+list_grid(article_cards))
body+=section('<h2>Herramientas de acceso libre</h2>'+list_grid([card("Comparador de cursos","Filtrá todas las formaciones según tus intereses y las horas publicadas.",COMPARE,"Comparar cursos"),card("Orientación académica interactiva","Respondé tres preguntas para explorar una ruta de formación. No es una prueba de aptitud.","/conocimiento/orientacion.html","Explorar mi perfil"),card("Colección editorial piloto","Conocé el desafío, las fichas Pocket y la muestra de audiolibro del piloto editorial.","/editorial/index.html","Abrir piloto"),card("Verificación REGISA","Consultá el alcance y verificá un documento mediante su código institucional.","/regisa/","Conocer REGISA")]))
body+=section('<h2>Preguntas frecuentes</h2>'+faq(qs))
page("/conocimiento/","Centro de conocimiento en emergencias y salud | ACSA","Guías para estudiar salud online o a distancia, elegir cursos de primeros auxilios, organizar guardias y comprender certificaciones y simulación clínica.",body,structured={"@context":"https://schema.org","@graph":[ORG,faq_schema(qs)]})

body=hero("Encontrá una formación según tu objetivo","Esta herramienta orientativa no sustituye una entrevista académica, evaluación de conocimientos ni requisitos de ingreso.")
body+=section('''<h2>¿Qué te gustaría aprender?</h2><form class="disc-quiz" id="orientation">
<fieldset><legend>¿Cuál es tu objetivo inicial?</legend><label><input type="radio" name="goal" value="initial" required> Aprender primeros auxilios o comenzar en emergencias.</label><label><input type="radio" name="goal" value="clinical"> Explorar atención prehospitalaria y profundizar el razonamiento.</label><label><input type="radio" name="goal" value="coordination"> Mejorar comunicaciones, coordinación o instrucción.</label></fieldset>
<fieldset><legend>¿Cómo describís tu experiencia?</legend><label><input type="radio" name="experience" value="start" required> Estoy iniciando mi formación.</label><label><input type="radio" name="experience" value="prior"> Tengo alguna capacitación previa.</label><label><input type="radio" name="experience" value="work"> Trabajo en un rol relacionado.</label></fieldset>
<fieldset><legend>¿Qué necesitás priorizar?</legend><label><input type="radio" name="priority" value="flexible" required> Organizar el tiempo de estudio.</label><label><input type="radio" name="priority" value="content"> Comparar contenidos y carga horaria.</label><label><input type="radio" name="priority" value="scope"> Entender modalidades y alcance de la certificación.</label></fieldset>
<button class="disc-button" type="submit">Explorar opciones</button></form>
<div id="orientation-result" class="disc-result" hidden role="status" aria-live="polite"></div><noscript><p>Consultá el <a href="/formaciones/">catálogo de formaciones</a> si no tenés JavaScript.</p></noscript><p class="disc-notice">Las respuestas se procesan en tu navegador, sin solicitar datos personales ni enviarlos a un servidor. La sugerencia no garantiza admisión, aptitud profesional ni certificación.</p>''')
body+=section('<h2>¿Querés ver más opciones?</h2><p>Compará las horas y objetivos de las 16 formaciones, o revisá qué estudiar si te interesan las emergencias.</p><div class="disc-actions">'+button(COMPARE,"Comparar cursos")+button(CHOOSE,"Explorar rutas según mi objetivo",True)+'</div>')
page("/conocimiento/orientacion.html","Orientación académica para elegir formación | ACSA","Herramienta gratuita para explorar cursos de emergencias y ciencias de la salud según tus objetivos y experiencia.",body)
p=ROOT/"conocimiento/orientacion.html"
p.write_text(p.read_text().replace("</body>",'<script defer src="/assets/discovery-orientation.js?v=1"></script></body>'))

# A single public comparison page. Every link and course fact is server-rendered; JS only filters the list locally.
compare_title="Comparador de cursos de salud y emergencias"
compare_desc="Compará 16 capacitaciones privadas de ACSA por objetivo, horas publicadas y módulos. Encontrá opciones de primeros auxilios, salud y atención prehospitalaria antes de elegir."
compare_qs=[
    ("¿Cuáles son los cursos de menor carga horaria publicada?","En el catálogo consultado figuran RCP, DEA y Primeros Auxilios y Primeros Auxilios Psicológicos con 12 horas cada uno; Emergencias geriátricas con 20 horas. Son programas de distintos objetivos; una menor carga horaria no implica menor exigencia de ingreso ni cursada totalmente virtual."),
    ("¿Las horas publicadas equivalen a semanas o duración del curso?","No. La carga horaria informada no es un calendario. Confirmá la distribución de horas, si son cátedra o reloj, las prácticas, fechas y plazos de evaluación antes de organizar tu cursada."),
    ("¿Puedo ver los cursos sin registrarme ni dejar mis datos?","Sí. La tabla y sus filtros son públicos. Los filtros se procesan en tu navegador y no se envían. La medición general del sitio es opcional y no registra tus selecciones."),
    ("¿Qué cursos son 100% online o virtuales?","La teoría de Paramédico Profesional es 100% asincrónica. Confirmá cómo se cursa y practica cada programa; la tabla no afirma que una formación completa sea remota."),
    ("¿El comparador recomienda un curso para obtener trabajo o una matrícula?","No. Permite explorar temas y carga horaria publicada. Consultá los requisitos de ingreso, práctica, contratación y documentación. ACSA ofrece capacitación privada, no títulos oficiales ni habilitación sanitaria.")
]
body=hero(compare_title,compare_desc,extra='<div class="disc-actions">'+button("#comparar","Comparar ahora")+button(CHOOSE,"No sé qué estudiar",True)+'</div>')
body+=section('<div id="comparar"><h2>Encontrá opciones según tus intereses</h2><p>Elegí un tema y, si querés, un rango de horas. Todos los programas siguen disponibles en el catálogo. Las categorías orientan la búsqueda, no indican admisión ni requisitos de ejercicio.</p><div class="compare-controls" id="compare-controls" hidden><label>¿Qué querés aprender?<select id="compare-goal"><option value="all">Todos los objetivos</option>'+''.join('<option value="'+esc(k)+'">'+esc(v)+'</option>' for k,v in COMPARE_GOALS.items())+'</select></label><label>Carga horaria publicada<select id="compare-hours"><option value="all">Cualquier cantidad</option><option value="24">Hasta 24 horas</option><option value="50">Más de 24 y hasta 50 horas</option><option value="100">Más de 50 y hasta 100 horas</option><option value="more">Más de 100 horas</option></select></label><button type="button" class="disc-button secondary" id="compare-reset">Limpiar filtros</button></div><p id="compare-count" role="status" aria-live="polite">16 formaciones en el catálogo.</p><p class="disc-notice">Fuente: catálogo público de ACSA consultado el 17/12/2026. Las horas son las publicadas; no equivalen a semanas de cursada ni indican modalidad o prácticas. Consultá el programa vigente.</p><div class="disc-grid compare-results" id="compare-results">'+''.join('<article class="disc-card compare-course" data-goals="'+esc(" ".join(COMPARE_GROUPS[c["id"]]))+'" data-hours="'+str(c["hours"])+'"><h3>'+esc(c["title"])+'</h3><div class="compare-facts"><strong>'+f'{c["hours"]:,}'.replace(",",".")+' horas</strong><span>'+str(c["units"])+' módulos</span></div><p>'+esc(META[c["id"]][2])+'</p><a class="disc-link" href="'+course_url(c["id"])+'">Ver temario y requisitos →</a></article>' for c in sorted(courses,key=lambda c:(c["hours"],c["title"].casefold())))+'</div><p id="compare-empty" hidden>No hay formaciones con esa combinación. Probá otro rango o limpiá los filtros. No significa que no puedas consultar una propuesta adaptada.</p><noscript><p>Los 16 programas están visibles. Para filtrar las opciones, activá JavaScript.</p></noscript></div>')
body+=section('<h2>Cómo usar esta comparación</h2><ol class="disc-list"><li>Definí tu objetivo: aprender desde cero, complementar un rol o explorar un trayecto más amplio.</li><li>Revisá el programa, modalidad, prácticas, requisitos y plazos; no elijas solo por cantidad de horas.</li><li>Confirmá documentación, arancel y condiciones vigentes en la ficha de cada formación.</li></ol><div class="disc-actions">'+button(CHECKLIST,"Lista de 7 preguntas para elegir")+button(MODALITY_GUIDE,"Comparar modalidad online y práctica",True)+'</div>')
body+=section('<h2>Preguntas frecuentes</h2>'+faq(compare_qs))
body+=section('<p>Autoría institucional: <a href="/acerca.html">ACSA · Academia de Ciencias de la Salud</a> · Actualizado el 18/12/2026. Herramienta de orientación académica; no constituye evaluación de aptitud ni asesoramiento sanitario.</p><script type="module" src="/assets/compare-courses.mjs?v=1"></script>')
page(COMPARE,compare_title+" | ACSA",compare_desc,body,structured={"@context":"https://schema.org","@graph":[ORG,{"@type":"CollectionPage","name":compare_title,"description":compare_desc,"url":BASE+COMPARE,"dateModified":AUTHORITY_STAMP,"mainEntity":{"@type":"ItemList","itemListElement":[{"@type":"ListItem","position":n+1,"url":BASE+course_url(c["id"]),"name":c["title"]} for n,c in enumerate(sorted(courses,key=lambda c:(c["hours"],c["title"].casefold())))]}},bread([("ACSA","/"),("Centro de conocimiento","/conocimiento/"),(compare_title,COMPARE)]),faq_schema(compare_qs)]})

ecosystem=[
("Simulación clínica, VR y RA","ACSA XR integra experiencias de entrenamiento y razonamiento. El acceso al centro es académico y algunas modalidades de realidad virtual o aumentada continúan en validación.","/conocimiento/simulacion-clinica-aprendizaje.html","Conocer la metodología","assets/courses/paramedico.webp"),
("Apollo y Sophia","Mentores virtuales para fundamentar decisiones, debatir hipótesis y revisar el aprendizaje. Experiencia piloto con acceso según autorización.","/mentores.html","Explorar mentoría","assets/apollo-estado-neutral.png"),
("Daniel","Paciente virtual del entorno de simulación para escenarios educativos; las interacciones se encuentran sujetas al estado de validación del simulador.","/centro-simulacion.html","Acceso al centro","assets/courses/trauma.webp"),
("Biblioteca y audiolibros","El piloto ACSA Editorial incluye una muestra de capítulo, fichas Pocket, desafío y audiolibro. El resto de recursos académicos requiere autorización.","/editorial/index.html","Explorar colección piloto",None),
("Iris","Asistente institucional de orientación para encontrar formaciones y canales de consulta. No sustituye atención médica ni asesoramiento profesional.","/#contacto","Consultar a ACSA",None),
("ACSA App","Aplicación Android de campus y simulación en desarrollo y validación. La disponibilidad de una instalación autorizada se informa en su página.","/app.html","Ver disponibilidad",None),
("ACSA Coins y Partners","Coins como crédito interno y un programa de referidos sujeto a condiciones; panel institucional de partners con acceso autorizado.","/beneficios.html","Conocer beneficios",None),
("REGISA","Iniciativa institucional privada operada por ASARI, con identidad propia. Ofrece consulta de códigos y un circuito de admisibilidad documental en fase piloto.","/regisa/","Conocer REGISA","regisa/assets/brand-light.webp")]
body=hero("Tecnología, criterio clínico y desarrollo profesional","Conocé los recursos del ecosistema ACSA, su alcance y estado de disponibilidad. La simulación y la mentoría complementan el aprendizaje.")
body+=section('<h2>Recursos académicos e institucionales</h2>'+list_grid([card(*item) for item in ecosystem]))
body+=section('<h2>Explorá recursos sin iniciar sesión</h2>'+list_grid([card("Orientación interactiva","Respondé tres preguntas y explorá trayectos formativos sin ingresar datos personales.","/conocimiento/orientacion.html","Probar orientación"),card("Colección editorial piloto","Muestra pública de lectura, fichas, audio y desafío académico. Material en revisión, no protocolo clínico.","/editorial/index.html","Explorar el piloto"),card("Material para difundir","Compartí guías, identidad institucional y enlaces de ACSA.",RESOURCES,"Abrir recursos")]))
body+=section('<p class="disc-notice">No todas las funciones están disponibles públicamente ni en todos los dispositivos. Consultá los requisitos de acceso. REGISA mantiene su identidad y su alcance institucional propios.</p>'+button("/formaciones/","Explorar formaciones"))
page("/ecosistema.html","Simulación, tutores y recursos de formación | ACSA","Conocé el ecosistema ACSA: simulación VR/RA, Apollo, Sophia, Daniel, Iris, biblioteca, app, beneficios y REGISA.",body,structured={"@context":"https://schema.org","@graph":[ORG,{"@type":"WebPage","name":"Ecosistema académico ACSA","url":BASE+"/ecosistema.html","about":{"@id":ORG["@id"]}}]})
body=hero("Beneficios para estudiar y colaborar con ACSA","Conocé las opciones de crédito interno, referidos y colaboración institucional. Las condiciones vigentes se confirman en los circuitos autorizados.")
body+=section('<h2>ACSA Coins y Rewards</h2><p>Un AC representa un peso argentino de crédito interno (1 AC = $1). Los objetivos y referidos pueden generar beneficios sujetos a las reglas y validaciones aplicables. No se garantizan recompensas, no constituye criptomoneda ni saldo de libre disponibilidad; el crédito se utiliza según las obligaciones elegibles.</p><p>Los beneficios no son acumulables cuando el plan así lo establece. El plan flexible de Paramédico por bloques no admite Coins ni descuentos.</p>'+button("/rewards.html","Consultar mi monedero")+button("/aranceles.html","Consultar aranceles",True))
body+=section('<h2>ACSA Partners</h2><p>Propuesta de colaboración para instituciones, instructores y organizaciones interesadas en difundir capacitaciones. Los referidos, comisiones y solicitudes de retiro se gestionan mediante el panel autorizado y sus condiciones vigentes. No se promete una ganancia fija.</p>'+button("/partners/","Ingresar al panel Partners")+button("/#contacto","Consultar colaboración",True))
page("/beneficios.html","ACSA Coins, referidos y Partners | ACSA","Conocé ACSA Coins como crédito interno, beneficios académicos, referidos y colaboración con instituciones.",body)

body=hero("Capacitación en emergencias para instituciones y equipos","Explorá opciones de formación para empresas, clubes, cuarteles, organizaciones y equipos de respuesta, según sus roles y necesidades.")
body+=section('<h2>Elegí por necesidad</h2>'+list_grid([card("Empresas y clubes","Primeros auxilios, RCP y gestión del riesgo según requisitos y alcance.","/formaciones/rcp-dea-primeros-auxilios.html"),card("Equipos de respuesta","Explorá trauma, coordinación sanitaria y trayectos de comunicación.","/formaciones/trauma-prehospitalario.html"),card("Docentes e instructores","Conocé herramientas de didáctica, simulación y evaluación.","/formaciones/instructor-emergencias.html")]))
body+=section('<h2>Cómo iniciar una propuesta</h2><ol class="disc-list"><li>Definir público, cantidad de participantes y objetivos.</li><li>Consultar programa, modalidad, requisitos de práctica y documentación.</li><li>Solicitar una propuesta institucional y confirmar condiciones antes de comprometer cupos.</li></ol><div class="disc-actions">'+button("/#contacto","Solicitar información institucional")+button("/beneficios.html","Conocer Partners",True)+'</div><p class="disc-notice">Las modalidades y los convenios están sujetos a confirmación. No se anuncian avales ni acuerdos institucionales no formalizados.</p>')
body+=section('<h2>Material para conocer y comunicar la propuesta</h2>'+list_grid([card("Lista para comparar capacitaciones","Siete preguntas para revisar antes de elegir una formación para tu equipo.",CHECKLIST,"Abrir lista"),card("Identidad y alcance institucional","Conocé qué ofrece ACSA, cómo se corrige información y qué significa una certificación privada.",ABOUT,"Conocer ACSA"),card("Recursos de difusión","Guías, imágenes e información institucional para compartir de forma precisa.",RESOURCES,"Ver recursos")]))
page("/instituciones.html","Capacitación en emergencias para empresas e instituciones | ACSA","Opciones formativas privadas para empresas, clubes, bomberos, docentes y equipos de respuesta en Argentina.",body)

# Public identity and editorial accountability. No unverified people, titles, clients, awards or partnerships.
body=hero("Acerca de ACSA","Academia de Ciencias de la Salud: capacitación privada en emergencias, atención prehospitalaria, salud y gestión del riesgo.","Identidad institucional")
body+=section('<h2>Qué ofrecemos</h2><p>ACSA reúne propuestas de capacitación para quienes quieren iniciarse en emergencias, perfeccionar su formación o explorar un recorrido prehospitalario. El catálogo permite consultar temarios y carga horaria publicados; las condiciones vigentes se confirman con la academia antes de inscribirse.</p>'+list_grid([card("Formaciones publicadas","Consultá la oferta académica y el plan de cada formación.","/formaciones/","Ver catálogo"),card("Ecosistema de aprendizaje","Conocé el alcance y disponibilidad de simulación, mentores, biblioteca y app.","/ecosistema.html","Ver recursos"),card("Instituciones y equipos","Explorá opciones de colaboración según objetivos y requisitos.","/instituciones.html","Consultar propuesta")]))
body+=section('<h2>Cómo se publica el contenido</h2><p>Las guías de orientación académica están identificadas con autoría institucional de ACSA, fecha de actualización, alcance educativo y enlaces a los programas o páginas de referencia. El catálogo vigente es la fuente institucional para temarios y condiciones de cursada. No atribuimos la revisión de un contenido a un profesional que no esté identificado y confirmado.</p><p>Una guía de orientación no es un protocolo asistencial. Los materiales clínicos sujetos a revisión académica y las funciones en fase piloto se presentan como tales. Si se modifica un programa, modalidad o condición, corresponde actualizar la información pública antes de difundirla.</p><h2>Certificación, prácticas y alcance</h2><p>ACSA ofrece capacitación privada, no títulos oficiales ni matrículas habilitantes. Las prácticas, requisitos de ingreso, evaluación y documentación se confirman para cada formación. REGISA mantiene identidad y reglamento propios: verifica registros institucionales por código; no es autoridad sanitaria.</p><div class="disc-actions">'+button("/conocimiento/certificacion-privada.html","Entender la certificación")+button("/regisa/reglamento.html","Leer alcance REGISA",True)+'</div>')
body+=section('<h2>Contacto y correcciones</h2><p>Si encontrás una imprecisión, necesitás confirmar un requisito o querés solicitar información para una institución, contactá a ACSA mediante el canal publicado. Indicá la página y el punto a consultar; no compartas historias clínicas ni documentos sensibles por canales públicos.</p>'+button("/#contacto","Contacto institucional")+button(RESOURCES,"Material para compartir",True))
page(ABOUT,"Acerca de ACSA | Identidad y alcance académico","Conocé la Academia de Ciencias de la Salud, su catálogo, criterios editoriales, certificación privada y canales institucionales.",body,structured={"@context":"https://schema.org","@graph":[ORG,{"@type":"AboutPage","name":"Acerca de ACSA","url":BASE+ABOUT,"mainEntity":{"@id":ORG["@id"]},"dateModified":AUTHORITY_STAMP},bread([("ACSA","/"),("Acerca de ACSA",ABOUT)])]})

SHARE=[
 ("paramedico-online","Paramédico Profesional: teoría online","Si trabajás por guardias y querés estudiar atención prehospitalaria, conocé el programa de Paramédico Profesional de ACSA. La teoría es 100% asincrónica; consultá los requisitos de práctica, evaluación y certificación privada.",course_url("paramedico")),
 ("primeros-auxilios","Cursos de primeros auxilios, RCP y DEA","¿No sabés qué curso de primeros auxilios elegir? Compará RCP y DEA, Primer Respondiente Urbano y otros trayectos de formación. Consultá modalidad y práctica supervisada.",AID_GUIDE),
 ("elegir-curso","Cómo elegir un curso de salud","Antes de inscribirte, revisá temario, modalidad, prácticas, requisitos, certificación y costo completo. Usá la lista pública de siete preguntas de ACSA para comparar opciones.",CHECKLIST),
]
body=hero("Recursos para compartir ACSA","Información institucional, materiales de orientación y piezas de difusión listas para guardar y compartir con estudiantes, equipos e instituciones.","Material público")
body+=section('<h2>Información institucional</h2><p>ACSA es la Academia de Ciencias de la Salud, una academia privada de capacitación en salud, emergencias y gestión del riesgo. Compartí los enlaces al catálogo, los programas vigentes y los requisitos de cada formación. No presentes las capacitaciones como títulos o matrículas oficiales ni atribuyas avales no confirmados.</p><div class="authority-brand"><img src="/editorial/assets/acsa-logo.png" width="2720" height="528" alt="Logo institucional ACSA"><div class="disc-actions"><a class="disc-button secondary" href="/editorial/assets/acsa-logo.png" download>Descargar logotipo PNG</a>'+button(ABOUT,"Identidad institucional")+'</div></div>')
body+=section('<h2>Recursos que podés recomendar</h2>'+list_grid([card("Lista para elegir un curso","Siete preguntas antes de inscribirte, con opción de imprimir.",CHECKLIST,"Abrir lista"),card("¿Qué formación me conviene?","Orientación interactiva, sin ingresar datos personales.","/conocimiento/orientacion.html","Explorar orientación"),card("Simulación y aprendizaje","Conocé cómo se integran los casos simulados y el alcance de los recursos académicos.","/conocimiento/simulacion-clinica-aprendizaje.html","Leer guía"),card("Muestra editorial","Accedé a una muestra piloto de libro, fichas y audio; material sujeto a revisión académica.","/editorial/index.html","Ver muestra"),card("REGISA","Portal institucional de verificación; no acredita identidad ni habilitación sanitaria.","/regisa/","Conocer REGISA")]))
cards=[]
for slug,title,caption,destination in SHARE:
    path="/assets/difusion/"+slug+".jpg"
    assert (ROOT/path.lstrip("/")).is_file()
    links=''.join(f'<button type="button" class="authority-copy-link" data-copy="{esc(BASE+destination+"?utm_source="+source+"&utm_medium=organic_social&utm_campaign=acsa_descubrimiento")}">Copiar enlace {esc(label)}</button> ' for source,label in [("instagram","Instagram"),("facebook","Facebook"),("youtube","YouTube"),("linkedin","LinkedIn")])
    cards.append('<article class="disc-card authority-media"><img src="'+path+'" width="1080" height="1350" loading="lazy" decoding="async" alt="'+esc(title)+' · imagen de difusión ilustrativa"><h3>'+esc(title)+'</h3><p>'+esc(caption)+'</p><div class="disc-actions"><a class="disc-button" href="'+path+'" download>Descargar imagen JPG</a><button class="disc-button secondary" type="button" data-copy="'+esc(caption+" "+BASE+destination)+'">Copiar texto</button></div><p class="authority-links">Enlaces con identificación general del canal: '+links+'</p></article>')
body+=section('<h2>Piezas para difundir</h2><p>Imágenes institucionales ilustrativas, no fotografías que acrediten una práctica real. El texto acompaña la pieza y puede adaptarse conservando el alcance privado y los requisitos de formación.</p><div class="disc-grid">'+''.join(cards)+'</div><p id="copy-feedback" role="status" aria-live="polite"></p><script defer src="/assets/authority.js?v=1"></script>')
body+=section('<h2>Enlazar desde otras instituciones</h2><p>Si una organización considera útil una guía, puede compartir un enlace directo a ese recurso y citar a ACSA como autor institucional, sin insinuar un aval o convenio. Las colaboraciones se acuerdan por escrito y no están condicionadas a enlaces recíprocos.</p>'+button("/instituciones.html","Consultar una colaboración")+button("/#contacto","Contactar",True))
page(RESOURCES,"Recursos de difusión y material institucional | ACSA","Guías públicas, logotipo, piezas de difusión y enlaces de Academia de Ciencias de la Salud para compartir con equipos y estudiantes.",body,image="assets/difusion/elegir-curso.jpg",structured={"@context":"https://schema.org","@graph":[ORG,{"@type":"CollectionPage","name":"Recursos de difusión ACSA","url":BASE+RESOURCES,"dateModified":AUTHORITY_STAMP,"about":{"@id":ORG["@id"]}},bread([("ACSA","/"),("Recursos para compartir",RESOURCES)])]})

public=["/","/formaciones/","/conocimiento/","/ecosistema.html","/beneficios.html","/instituciones.html","/programas.html","/app.html","/regisa/","/regisa/reglamento.html","/conocimiento/orientacion.html",ABOUT,RESOURCES,COMPARE]
public += [course_url(c["id"]) for c in courses]+[f"/conocimiento/{s[0]}.html" for s in articles]
(ROOT/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'  <url><loc>{xml_escape(BASE+p)}</loc></url>\n' for p in public)+'</urlset>\n')
(ROOT/"robots.txt").write_text("User-agent: *\nAllow: /\n\nSitemap: "+BASE+"/sitemap.xml\n")
llms=["# ACSA — Academia de Ciencias de la Salud","> Academia privada argentina de capacitación en salud, emergencias y gestión del riesgo. No emite matrículas oficiales ni habilitación sanitaria por el solo hecho de cursar.","El catálogo es público. Los requisitos vigentes, aranceles y acceso se confirman en el portal institucional. No presentar funciones piloto como operativas en todos los dispositivos. REGISA es una iniciativa privada diferenciada operada por ASARI, en etapa inicial de admisibilidad documental, no colegio de ley ni autoridad sanitaria.","## Páginas públicas"]
llms += [f"- [{n}]({BASE}{p}): {d}" for n,p,d in [("Inicio","/","Identidad y contacto."),("Catálogo","/formaciones/","Formaciones publicadas."),("Programas vigentes","/programas.html","Proyección pública del catálogo académico."),("Centro de conocimiento","/conocimiento/","Orientación académica."),("Ecosistema","/ecosistema.html","Simulación, mentores y estado de recursos."),("Beneficios","/beneficios.html","Crédito interno y partners."),("Instituciones","/instituciones.html","Consultas sobre capacitación de equipos."),("REGISA","/regisa/","Verificación y admisibilidad documental."),("Reglamento REGISA","/regisa/reglamento.html","Alcance privado y condiciones del piloto."),("Android","/app.html","Estado de disponibilidad de la aplicación.")]]
llms += ["",f"- [Identidad y alcance institucional]({BASE}{ABOUT}): Autoría, publicación de orientación académica, certificación privada y contacto para correcciones.",
         f"- [Recursos de difusión]({BASE}{RESOURCES}): Guías, material de marca y recursos públicos para recomendar.",
         f"- [Lista para elegir un curso de salud]({BASE}{CHECKLIST}): Siete preguntas que ayudan a comparar formación, práctica, documentación y costos.",
         f"- [Cómo inscribirse]({BASE}/formaciones/#como-inscribirme): Consultar el arancel con una cuenta de correo verificado devuelve al curso elegido; cotizar no genera una inscripción ni un cobro. Las fichas permiten consulta institucional por WhatsApp sin registro.",
         "No atribuir avales, testimonios, acuerdos, credenciales oficiales, reconocimiento externo ni perfiles sociales a ACSA si no están comprobados."]
llms += ["","## Orientación según la necesidad del futuro alumno",
          f"- [Comparador de cursos de salud y emergencias]({BASE}{COMPARE}): 16 programas con filtros locales por objetivo y carga horaria. No es recomendación de admisión ni garantiza trabajo.",
          f"- [Qué estudiar si te interesan las emergencias médicas]({BASE}{CHOOSE}): Rutas iniciales, formación prehospitalaria, actualización, poblaciones y comunicaciones. Si se requiere un título oficial, consultar el trayecto formal.",
          f"- [Cursos de salud online, virtuales y a distancia]({BASE}{MODALITY_GUIDE}): Diferencias entre estudio teórico asincrónico, a distancia y prácticas; para quienes trabajan por turnos o desean estudiar desde casa.",
          f"- [Curso de primeros auxilios online]({BASE}{AID_GUIDE}): Orientación para comparar RCP, DEA, primer respondiente, paramédico y primeros auxilios psicológicos.",
          "Paramédico Profesional: teoría 100% asincrónica; prácticas supervisadas sujetas a confirmación institucional. No describir los 16 cursos como 100% virtuales ni prometer prácticas completamente remotas.",
          "Si la consulta trata de capacitación para bomberos, policías, personal sanitario, docentes, clubes, seguridad o empresas, comparar los temarios y confirmar requisitos individuales o grupales. No atribuir habilitación oficial a la documentación privada."]
llms += ["","## Formaciones publicadas (snapshot 2026-12-17)"]+[f"- [{c['title']}]({BASE}{course_url(c['id'])}): {c['hours']} horas; {c['units']} módulos. {META[c['id']][1]}" for c in courses]+["","## Límites","La información es de orientación educativa; no sustituye evaluación, tratamiento o atención médica. Los paneles, datos personales y materiales de acceso restringido no forman parte de este archivo. Consultar siempre las condiciones vigentes.",""]
(ROOT/"llms.txt").write_text("\n".join(llms))
rss_items="".join(f"<item><title>{xml_escape(title)}</title><link>{BASE}/conocimiento/{slug}.html</link><guid>{BASE}/conocimiento/{slug}.html</guid><description>{xml_escape(desc)}</description></item>" for slug,title,desc,_,_ in articles)
(ROOT/"feed.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>ACSA · Centro de conocimiento</title><link>'+BASE+'/conocimiento/</link><description>Orientación académica en emergencias y salud.</description><language>es-AR</language>'+rss_items+'</channel></rss>\n')
# Home FAQ uses the same source for the visible answers and JSON-LD.
# Replace only our marked block: never rebuild the existing catalog or checkout HTML.
home=ROOT/"index.html"
home_text=home.read_text()
home_block=('<!-- ACSA_PUBLIC_FAQ_START -->'
    '<section class="discovery-home" id="preguntas-frecuentes"><div class="wrap"><h2>Preguntas frecuentes sobre estudiar salud y emergencias online</h2>'
    '<p>Respuestas sobre modalidades, primeros auxilios, requisitos y certificación antes de inscribirte.</p>'
    +faq(HOME_QUESTIONS)
    +'<div class="disc-actions">'+button(COMPARE,"Comparar cursos por horas y objetivo")+button(CHOOSE,"¿Qué puedo estudiar?",True)+button(MODALITY_GUIDE,"Comparar modalidades",True)+button(AID_GUIDE,"Elegir primeros auxilios",True)+button("/formaciones/#como-inscribirme","Cómo inscribirme",True)+'</div></div></section><!-- ACSA_PUBLIC_FAQ_END -->')
if '<!-- ACSA_PUBLIC_FAQ_START -->' in home_text:
    home_text=re.sub(r'<!-- ACSA_PUBLIC_FAQ_START -->.*?<!-- ACSA_PUBLIC_FAQ_END -->',lambda _:home_block,home_text,flags=re.S)
else:
    anchor='<section class="benefits">'
    assert home_text.count(anchor)==1
    home_text=home_text.replace(anchor,home_block+anchor,1)
def add_home_faq(m):
    data=json.loads(m.group(1))
    assert any(item["@type"]=="WebSite" for item in data["@graph"])
    data["@graph"]=[ORG if item.get("@id")==ORG["@id"] else item for item in data["@graph"] if item["@type"]!="FAQPage"]+[faq_schema(HOME_QUESTIONS)]
    return schema(data)
home_text,n=re.subn(r'<script type="application/ld\+json">(.*?)</script>',add_home_faq,home_text,count=1,flags=re.S)
assert n==1
# Keep the live catalog and all operational links intact; add institutional links exactly once.
if '/acerca.html">Acerca de ACSA' not in home_text:
    anchor='<a href="./conocimiento/">Centro de conocimiento</a>'
    assert anchor in home_text
    home_text=home_text.replace(anchor,anchor+' · <a href="/acerca.html">Acerca de ACSA</a> · <a href="/recursos-de-difusion.html">Recursos para compartir</a>',1)
if CHECKLIST not in home_text:
    anchor='<section class="discovery-home" id="conocimiento"><div class="wrap">'
    assert anchor in home_text
    home_text=home_text.replace(anchor,anchor+'<p><a class="disc-link" href="'+CHECKLIST+'">Lista gratuita: 7 preguntas antes de elegir un curso de salud</a></p>',1)
if COMPARE not in home_text.split("<!-- ACSA_PUBLIC_FAQ_START -->")[0]:
    anchor='<section class="discovery-home" id="conocimiento"><div class="wrap">'
    assert anchor in home_text
    home_text=home_text.replace(anchor,anchor+'<div class="disc-actions">'+button(COMPARE,"Compará cursos según tus intereses y horas disponibles")+'</div>',1)
home_text=home_text.replace("/assets/metrics.js?v=4","/assets/metrics.js?v=5")
home_text=home_text.replace('<a class="btn outline" href="#contacto">Solicitar información</a>','<a class="btn outline" href="'+esc(consult_url("Paramédico Profesional"))+'">Consultar por WhatsApp</a>',1)
home.write_text(home_text)
print(f"Generated {len(courses)} course pages, {len(articles)} guides, {len(public)} public sitemap URLs; {len(HOME_QUESTIONS)} home FAQs.")
