/** Glosario de términos técnicos de contratación pública colombiana (SECOP). */
export const GLOSSARY: Record<string, string> = {
  'SECOP': 'Sistema Electrónico de Contratación Pública: la plataforma oficial de Colombia Compra Eficiente donde las entidades públicas publican sus procesos y contratos.',
  'SECOP II': 'Segunda versión del Sistema Electrónico de Contratación Pública: gestiona el proceso completo (publicación, oferta, adjudicación y ejecución) en línea.',
  'SECOP I': 'Primera versión del sistema, usada para publicar procesos y contratos hasta su reemplazo gradual por SECOP II; aún se usa para algunos procesos de entidades más pequeñas.',
  'LICITACIÓN PÚBLICA': 'Modalidad de selección por convocatoria pública abierta a cualquier interesado, usada cuando no aplica ninguna otra modalidad; es la más regulada y transparente.',
  'SELECCIÓN ABREVIADA': 'Modalidad de selección simplificada para bienes y servicios de características uniformes, menor cuantía u otros casos definidos por ley, con menos trámites que una licitación.',
  'CONCURSO DE MÉRITOS': 'Modalidad usada para contratar servicios de consultoría o proyectos de arquitectura e ingeniería, donde se evalúa principalmente la experiencia y calidad técnica del proponente.',
  'CONTRATACIÓN DIRECTA': 'Modalidad excepcional donde la entidad contrata directamente con un proveedor específico, sin convocatoria pública, solo en los casos taxativos que permite la ley (urgencia manifiesta, prestación de servicios profesionales, etc.).',
  'MÍNIMA CUANTÍA': 'Procedimiento simplificado para compras de bajo valor (un tope fijado anualmente según los ingresos de la entidad), con trámites mínimos y plazos cortos.',
  'RÉGIMEN ESPECIAL': 'Contratación regida por normas propias de la entidad (p. ej. empresas de servicios públicos o entidades financieras estatales) en vez del Estatuto General de Contratación.',
  'SUBASTA INVERSA': 'Mecanismo donde los proponentes compiten bajando su precio en tiempo real (presencial o electrónico) para ganar el contrato de bienes o servicios de características uniformes.',
  'URGENCIA MANIFIESTA': 'Declaración excepcional que permite contratar de forma inmediata y sin los trámites habituales ante situaciones de emergencia, desastre o necesidad apremiante.',
  'EN EJECUCIÓN': 'El contrato está vigente y el contratista está actualmente cumpliendo sus obligaciones.',
  'MODIFICADO': 'El contrato tuvo al menos un cambio formal (otrosí/adición) en su valor, plazo o alcance después de la firma inicial.',
  'TERMINADO': 'El contrato cumplió su plazo o se dio por finalizado, pero aún no se ha liquidado formalmente.',
  'LIQUIDADO': 'El contrato ya cerró administrativa y financieramente: se verificó el cumplimiento total y se saldaron las cuentas entre las partes.',
  'CERRADO': 'El proceso contractual quedó cerrado en la plataforma, generalmente tras la liquidación o terminación definitiva.',
  'CDP': 'Certificado de Disponibilidad Presupuestal: documento que garantiza que la entidad tiene presupuesto apartado antes de comprometerse a contratar.',
  'RP': 'Registro Presupuestal: documento que compromete definitivamente el presupuesto una vez se firma el contrato, afectando el CDP correspondiente.',
  'OTROSÍ': 'Documento que modifica un contrato ya firmado (cambia plazo, valor u otras condiciones) sin reemplazarlo por uno nuevo.',
  'ADICIÓN': 'Aumento del valor o del plazo de un contrato ya existente mediante un otrosí, dentro de los límites que permite la ley.',
  'INTERVENTORÍA': 'Supervisión técnica, administrativa y financiera de un contrato realizada por un tercero contratado para ese fin (a diferencia de un supervisor, que es un funcionario de la propia entidad).',
};

const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toUpperCase();

const NORMALIZED_ENTRIES = Object.entries(GLOSSARY).map(([term, def]) => [normalize(term), def] as const);

/** Finds the glossary definition for a raw SECOP value, matching exactly or as a substring (longest match wins). */
export function findGlossaryDefinition(rawTerm: string | null | undefined): string | null {
  if (!rawTerm) return null;
  const normalized = normalize(rawTerm);

  const exact = NORMALIZED_ENTRIES.find(([key]) => key === normalized);
  if (exact) return exact[1];

  const substringMatches = NORMALIZED_ENTRIES.filter(([key]) => normalized.includes(key));
  if (substringMatches.length === 0) return null;
  substringMatches.sort((a, b) => b[0].length - a[0].length);
  return substringMatches[0][1];
}
