from pathlib import Path
from urllib.parse import urlunsplit
from engine.build_site import construir_sitio
from engine.normalizer import calcular_sha256, normalizar_tipografia
from engine.schemas import FichaDoctrinal, MetadatosBOE, SeccionesGoldStandard

meta = MetadatosBOE(
    fecha="2026-05-20",
    boe_id="BOE-A-1978-31229",
    rango="Constitucion Espanola",
    titulo_norma="Constitucion Espanola (BOE-A-2026-10881)",
    url_oficial=urlunsplit(("https", "www.boe.es", "/buscar/act.php", "id=BOE-A-1978-31229", "")),
    estado_vigencia="En vigor",
    sha256_xml=calcular_sha256("BOE-A-1978-31229"),
)

s1 = (
    "El `art. 47 CE` representa la estafa social mas sangrante del pacto constitucional de 1978: proclama el derecho universal a una «vivienda digna y adecuada» y ordena impedir la «especulacion» con el suelo, pero inmediatamente es desactivado en su totalidad por el cerrojo procesal del `art. 53.3 CE`, que impide a cualquier persona sin hogar, inquilina o familia hipotecada exigir ante un juzgado el acceso a una vivienda o frenar un lanzamiento.\n\n"
    "Mientras el derecho a la vivienda queda relegado a mero principio retorico sin tutela judicial directa, el `art. 33 CE` blinda la propiedad privada especulativa, el `art. 38 CE` protege el negocio inmobiliario y turistico de los fondos de inversion y el `art. 135 CE` estrangula la inversion publica en vivienda social. Mas aun, al restringir su enunciado literal a «todos los espanoles», el texto excluye formalmente a las personas migrantes residentes y guarda silencio sobre la emergencia habitacional extrema de las personas sin hogar."
)

s2 = (
    "1. Contraste con el ordenamiento juridico interno:\n"
    "Esta mercantilizacion absoluta del derecho a habitar se ejecuta mediante un denso entramado legislativo civil, procesal, hipotecario, urbanistico y penal al servicio del rentismo y el capital financiero. En el ambito civil y procesal, el `art. 348 CC` consagra un dominio individualista sin limite efectivo frente al acaparamiento ocioso de millones de inmuebles, los `arts. 1091 y 1255 CC` encubren contratos de arrendamiento usurarios bajo la ficcion de autonomia de la voluntad, y la `Ley 1/2000`, de Enjuiciamiento Civil (`arts. 250.1, 441.1 bis y 695 LEC`), articula juicios verbales sumarios de desahucio y ejecuciones hipotecarias expres donde se arroja a familias enteras a la calle sin garantizar previamente una alternativa habitacional digna. Paralelamente, la `Ley 29/1994`, de Arrendamientos Urbanos (`LAU`), permite la temporalidad contractual, los alquileres de temporada fraudulentos y las subidas abusivas de renta; la `Ley 11/2009` (`SOCIMI`) exime de tributacion corporativa a los mayores caseros especulativos del pais; el `Real Decreto Legislativo 7/2015` (Texto Refundido de la Ley de Suelo y Rehabilitacion Urbana) entrega el urbanismo a la recalificacion especulativa y la gentrificacion turistica; y la `Ley 12/2023`, por el derecho a la vivienda, mantiene la desproteccion real frente a los lanzamientos al carecer de mecanismos coercitivos de expropiacion de uso y de regulacion vinculante e inmediata en todo el territorio. Al mismo tiempo, el `Codigo Penal` castiga con implacabilidad la ocupacion pacifica de viviendas vacias de bancos y fondos por estado de necesidad (`art. 245.2 CP`) y criminaliza las protestas antidesahucios (`arts. 172, 550 y 557 CP`), mientras mantiene en la impunidad factica el acoso inmobiliario (`art. 173.1 CP`) y la actuacion violenta de empresas privadas de desocupacion que allanan moradas y cortan suministros basicos.\n\n"
    "2. Primacia del Derecho Internacional de los Derechos Humanos (`arts. 10.2 y 96.1 CE`):\n"
    "La ejecucion de desahucios sin alternativa habitacional, el acaparamiento especulativo de viviendas vacias mientras existen miles de personas durmiendo en la calle y la expulsion vecinal por turistificacion colisionan frontalmente con el bloque internacional y europeo de derechos humanos ratificado por Espana, cuya primacia jerarquica garantizan los `arts. 10.2 y 96.1 CE` y el `art. 31 de la Ley 25/2014`, de Tratados y otros Acuerdos Internacionales. De acuerdo con los `arts. 26 y 27 de la Convencion de Viena sobre el Derecho de los Tratados de 1969`, el Estado espanol no puede invocar la degradacion interna de los principios rectores del `art. 53.3 CE` ni la proteccion de la propiedad inmobiliaria para eludir la exigibilidad inmediata del derecho humano a la vivienda. Resultan de aplicacion directa el `art. 25.1 de la Declaracion Universal de los Derechos Humanos de 1948`, el `art. 11.1 del Pacto Internacional de Derechos Economicos, Sociales y Culturales` (`PIDESC`, desarrollado por las `Observaciones Generales n.º 4 y n.º 7 del Comite DESC de la ONU`, que prohiben terminantemente todo desalojo forzoso que deje a una persona en situacion de calle), la `Convencion sobre los Derechos del Nino` (`art. 27`), la `CEDAW`, la `CERD` y la `Convencion sobre los Derechos de las Personas con Discapacidad` (`art. 19`). En el ambito europeo vinculan directamente los `arts. 3, 8 y 14 del Convenio Europeo de Derechos Humanos` (`CEDH`), el `art. 31 de la Carta Social Europea Revisada` y los `arts. 7 y 34.3 de la Carta de los Derechos Fundamentales de la Union Europea`. Conforme al principio lex iniusta non est lex, carece de toda validez moral y juridica cualquier titulo de propiedad o contrato especulativo que mantenga viviendas vacias mientras haya un solo ser humano durmiendo a la intemperie."
)

s3 = (
    "El `Comite de Derechos Economicos, Sociales y Culturales de Naciones Unidas` (`Comite DESC`) ha emitido numerosas condenas directas contra Espana —entre ellas `I.D.G. c. Espana` (`E/C.12/55/D/2/2014`), `Ben Djazia y Bellili c. Espana` (`E/C.12/61/D/5/2015`), `Lopez Alban c. Espana` (`E/C.12/66/D/37/2018`), `Gomez-Limon Pardo c. Espana` (`E/C.12/67/D/52/2018`), `El Ayoubi y El Azouan Azouz c. Espana` (`E/C.12/69/D/54/2018`) y `Taghzouti c. Espana` (`E/C.12/72/D/160/2019`)—, dictaminando que los tribunales y administraciones espanolas violan directamente el `art. 11.1 del PIDESC` cada vez que ordenan o ejecutan un desahucio sin realizar un juicio previo de proporcionalidad y sin garantizar previamente una alternativa habitacional adecuada, estable y digna en la comunidad.\n\n"
    "Asimismo, el `Tribunal Europeo de Derechos Humanos` (`TEDH`), en sentencias fundamentales como `Connors c. Reino Unido` (`demanda n.º 66746/01`), `Yordanova y otros c. Bulgaria` (`demanda n.º 25446/06`), `Winterstein y otros c. Francia` (`demanda n.º 27013/07`) y `M.S.S. c. Belgica y Grecia` (`demanda n.º 30696/09`), ha establecido que la perdida del hogar constituye una de las injerencias mas extremas en el derecho al respeto del domicilio del `art. 8 CEDH` y que abandonar a personas vulnerables en la calle constituye un trato degradante prohibido por el `art. 3 CEDH`. Por su parte, el `Tribunal de Justicia de la Union Europea` (`TJUE`), en asuntos como `Aziz` (`C-415/11`), `Kusionova` (`C-34/13`) y `Cali Apartments` (`C-724/18 y C-727/18`), vinculo la tutela frente a clausulas hipotecarias abusivas con el derecho fundamental al domicilio del `art. 7 de la Carta de los Derechos Fundamentales de la Union Europea` y avalo la restriccion estricta del alquiler turistico. En el ambito interno, la `STS 1263/2018` y la `STC 140/2018` obligan a los tribunales espanoles a ejecutar los dictamenes de los comites de Naciones Unidas y aplicar el control difuso de convencionalidad."
)

s4 = (
    "Segun el `Censo de Poblacion y Viviendas del Instituto Nacional de Estadistica` (`INE`), en Espana existen mas de 3,8 millones de viviendas vacias (cerca del 14 % del parque residencial total), mientras las estadisticas del `Consejo General del Poder Judicial` (`CGPJ`) documentan mas de un millon de lanzamientos practicados desde 2008 (cerca de 30.000 desahucios anuales en la actualidad, mas del 70 % derivados del impago de alquileres abusivos), en un pais cuyo parque publico de vivienda en alquiler social apenas alcanza el 2,5 % del total frente a una media europea superior al 9 %.\n\n"
    "Los datos de la `Encuesta sobre Personas sin Hogar del INE` acreditan un incremento acelerado del sinhogarismo —con decenas de miles de personas viviendo en la calle, infraviviendas o albergues masificados—, demostrando que los miles de millones de euros destinados a redes asistenciales paliativas fracasan por negarse a garantizar la concesion directa de una vivienda digna. Paralelamente, los informes del `Banco de Espana` y del `INE` demuestran que el precio medio del alquiler ha subido mas de un 60 % en la ultima decada (superando los 1.100 a 1.400 euros mensuales en las principales areas metropolitanas, muy por encima del tope del 20 % sobre la Renta Basica Universal de 1.147 euros mensuales), mientras las `SOCIMI` y grandes tenedores acumulan miles de viviendas disfrutando de exenciones fiscales casi totales y mas de 350.000 viviendas de uso turistico vacian los barrios historicos."
)

s5 = (
    "Desde la economia politica critica del espacio y la teoria del derecho, el `art. 47 CE` desvela la contradiccion central entre el derecho humano a habitar y la vivienda convertida en activo financiero de extraccion de rentas. Como demostraron Friedrich Engels en «Contribucion al problema de la vivienda» con «...el modo de produccion capitalista reproduce constantemente los mismos males que pretende remediar...» y David Harvey en «Ciudades rebeldes» con «...el mercado inmobiliario opera como el principal circuito secundario de acumulacion por desposesion...», lo que el capital concede nominalmente en el salario lo recupera multiplicado a traves del alquiler y la hipoteca.\n\n"
    "En esa misma linea, Louis Althusser en «Ideologia y aparatos ideologicos de Estado» explica como la proclamacion retorica de un derecho sin garantia judicial opera como dispositivo ideologico mientras los tribunales ejecutan lanzamientos, y Henri Lefebvre en «El derecho a la ciudad» junto a Raquel Rolnik en «La guerra de los lugares» evidencian que entregar el suelo a fondos transnacionales y al turismo expulsa la vida comunitaria del espacio urbano. Desde la biopolitica estudiada por Michel Foucault en «Vigilar y castigar» y Judith Butler en «Vida precaria», las ordenanzas punitivas, la arquitectura hostil y los albergues disciplinarios gestionan la exclusion corporal de quienes carecen de techo, mientras Silvia Federici en «El patriarcado del salario» y Yayo Herrero en «Los cinco elementos» senalan tanto el impacto estructural de la inseguridad habitacional sobre los hogares de cuidados como la barbarie ecologica de hormigonar costas y vegas para construir urbanizaciones vacias. Frente al rentismo capitalista, la tradicion libertaria y comunalista —desde Pierre-Joseph Proudhon en «Que es la propiedad?» y Piotr Kropotkin en «La conquista del pan» hasta John Turner en «Vivienda: todo el poder para los usuarios» y Murray Bookchin en «La ecologia de la libertad»— sostiene que la morada pertenece a quien la habita y legitima la recuperacion comunitaria de edificios vacios."
)

s6 = (
    "Reclamamos la exigibilidad judicial directa, preferente y sumaria del derecho a la vivienda equiparandolo a los derechos fundamentales de la Seccion Primera, la prohibicion absoluta e inderogable de ejecutar cualquier desahucio o lanzamiento de vivienda habitual sin alternativa habitacional publica digna, estable y permanente garantizada previamente, y la dacion en pago retroactiva obligatoria con condonacion total de la deuda remanente.\n\n"
    "Reclamamos la erradicacion inmediata del sinhogarismo sustituyendo el modelo asistencial paliativo y de albergues masificados por la concesion directa, inmediata e incondicional de una vivienda digna, individual o familiar y estable desde el primer dia, sin requisitos previos de empleo, abstinencia ni tutela burocratica.\n\n"
    "Reclamamos la incorporacion inmediata e inalienable al parque publico de alquiler social del cien por cien de los inmuebles y suelos propiedad de la SAREB y de las entidades bancarias rescatadas con dinero publico, asi como la expropiacion forzosa inmediata del usufructo durante al menos quince anos de todas las viviendas mantenidas vacias durante mas de seis meses por fondos de inversion, SOCIMI y grandes tenedores.\n\n"
    "Reclamamos un sistema estatal vinculante de regulacion y rebaja de los alquileres que fije un tope maximo del veinte por ciento de los ingresos netos de la unidad de convivencia, el restablecimiento de la prorroga forzosa indefinida de los contratos de vivienda habitual, la prohibicion de los alquileres de temporada fraudulentos y la derogacion del regimen fiscal privilegiado de las SOCIMI.\n\n"
    "Reclamamos la ilegalizacion inmediata de las empresas privadas de desocupacion, la derogacion del articulo 245.2 del Codigo Penal para despenalizar la ocupacion pacifica de inmuebles vacios propiedad de personas juridicas o grandes tenedores, la prohibicion absoluta de cortar suministros basicos de agua, electricidad o gas en cualquier vivienda habitual y la nulidad de toda clausula que discrimine por origen, identidad, prestaciones o convivencia con animales de compania."
)

sec = SeccionesGoldStandard(
    i_texto_literal_y_eficacia=normalizar_tipografia(s1),
    ii_contradicciones_organicas=normalizar_tipografia(s2),
    iii_jurispridencia_control=normalizar_tipografia(s3),
    iv_indicadores_empiricos=normalizar_tipografia(s4),
    v_marco_teorico_critico=normalizar_tipografia(s5),
    vi_reclamaciones_minimos=normalizar_tipografia(s6),
)

ficha = FichaDoctrinal(
    id="art_047",
    tipo_fuente="constitucion",
    numero_articulo="47",
    titulo_encabezado="ARTICULO 47 DE LA CONSTITUCION ESPANOLA DE 1978: LA VIVIENDA COMO DERECHO HUMANO FUNDAMENTAL VINCULANTE FRENTE AL EXPOLIO RENTISTA, EL DESAHUCIO Y EL SINHOGARISMO",
    subtitulo_pregunta="¿Puede proclamarse constitucionalmente el derecho a una vivienda digna y prohibir la especulacion mientras el articulo 53.3 CE impide reclamar una casa ante un juez y el Codigo Penal castiga ocupar pisos vacios de bancos?",
    cita_literal_bloque="1. Todos los espanoles tienen derecho a disfrutar de una vivienda digna y adecuada. Los poderes publicos promoveran las condiciones necesarias y estableceran las normas pertinentes para hacer efectivo este derecho, regulando la utilizacion del suelo de acuerdo con el interes general para impedir la especulacion.\n2. La comunidad participara en las plusvalias que genere la accion urbanistica de los entes publicos.",
    ultima_interpretacion=meta,
    historial_boe=[meta],
    secciones=sec,
)

Path("constitucion/data/constitucion/art_047.json").write_text(ficha.to_json(), encoding="utf-8")
construir_sitio()
print("Articulo 47 Gold Standard (12 paginas) actualizado OK.")
