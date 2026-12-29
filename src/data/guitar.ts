export const guitarTechniques = [
  {
    id: 'bends', label: 'Bends', icon: 'bend', string: 3,
    subtitle: 'Dos alturas, un solo traste',
    theory: 'Un bend sube la altura al estirar la cuerda hacia un lado. Un bend de un tono debe sonar como la nota situada dos trastes más arriba.',
    notation: '7b9r7', key: 'b = estirar · r = soltar',
    practice: [
      "Toca primero el traste 9 de la tercera cuerda y memoriza el Mi.",
      "Vuelve al 7, pulsa una vez y estira hasta igualar ese Mi.",
      "Sostén un pulso y regresa al Re sin volver a pulsar.",
    ],
    check: 'Alterna el Mi del traste 9 con tu bend. Las dos notas deberían coincidir en altura.',
    steps: [
      { tab: '7', fret: 7, note: 'Re', tip: 'Pisa el traste 7 con el anular. Apoya el dedo medio detrás y pulsa la tercera cuerda.' },
      { tab: 'b9', fret: 9, note: 'Mi', tip: 'Sigue en el traste 7. Empuja la cuerda hacia las más graves hasta alcanzar el Mi de referencia.' },
      { tab: 'r7', fret: 7, note: 'Re', tip: 'Reduce la tensión poco a poco hasta recuperar el Re sin apagar la cuerda.' },
    ],
  },
  {
    id: 'slides', label: 'Slides', icon: 'slide', string: 2,
    subtitle: 'Conecta dos trastes con una pulsación',
    theory: 'En un slide, el dedo se desliza a lo largo de la cuerda mientras vibra. La altura recorre los trastes intermedios hasta llegar a la nota de destino.',
    notation: '5/8\\5', key: '/ = subir · \\ = bajar',
    practice: [
      "En la segunda cuerda, pulsa el traste 5 con el índice.",
      "En el siguiente pulso desliza ese mismo dedo al 8 y en el tercero vuelve al 5.",
      "Usa una sola pulsación de púa.",
    ],
    check: 'Debes oír Mi, Sol y Mi conectados. Si se corta el sonido, mantén el contacto durante el recorrido.',
    steps: [
      { tab: '5', fret: 5, note: 'Mi', tip: 'Pulsa justo detrás del traste 5. Deja que el Mi suene antes de mover el dedo.' },
      { tab: '/8', fret: 8, note: 'Sol', tip: 'Desliza el índice hacia el cuerpo de la guitarra y detente justo detrás del traste 8.' },
      { tab: '\\5', fret: 5, note: 'Mi', tip: 'Desliza hacia la cejuela hasta el traste 5. Escucha cómo baja la altura.' },
    ],
  },
  {
    id: 'tapping', label: 'Tapping', icon: 'tap', string: 1,
    subtitle: 'Una frase entre las dos manos',
    theory: 'En el tapping, un dedo de la mano que normalmente pulsa las cuerdas golpea un traste para hacer sonar la nota. Al retirarlo, queda sonando una nota que la otra mano ya tiene pisada.',
    notation: '5h8t12p8p5', key: 'h = ligado ascendente · t = tap · p = ligado descendente',
    practice: [
      "En la primera cuerda, toca La en el 5, liga al Do del 8 y golpea el 12 para producir Mi.",
      "Retira los dedos en orden inverso.",
      "Empieza despacio y da a cada nota la misma duración.",
    ],
    check: 'Escucha cinco notas parejas. Si el Do desaparece después del tap, mantén el traste 8 pisado hasta que vuelva a sonar.',
    steps: [
      { tab: '5', fret: 5, note: 'La', tip: 'Mantén el índice en el traste 5 y pulsa la primera cuerda.' },
      { tab: 'h8', fret: 8, note: 'Do', tip: 'Sin levantar el índice, golpea el traste 8 con el meñique de la misma mano.' },
      { tab: 't12', fret: 12, note: 'Mi', tip: 'Con un dedo de la mano de la púa, golpea justo detrás del traste 12. Conserva pisados el 5 y el 8.' },
      { tab: 'p8', fret: 8, note: 'Do', tip: 'Retira el dedo del 12 rozando ligeramente la cuerda para que suene el Do del 8.' },
      { tab: 'p5', fret: 5, note: 'La', tip: 'Haz lo mismo al soltar el meñique del 8. El índice sigue pisando el La del 5.' },
    ],
  },
  {
    id: 'hammer-ons', label: 'Hammer-ons', icon: 'hammer', string: 2,
    subtitle: 'Sube de nota con un golpe de dedo',
    theory: 'El hammer-on es un ligado ascendente. Después de pulsar la primera nota, un dedo de la mano que pisa golpea un traste más alto para hacer sonar la segunda.',
    notation: '5h7h8', key: 'h = ligado ascendente',
    practice: [
      'Pulsa el traste 5 de la segunda cuerda con el índice apoyado.',
      'Golpea el 7 con el anular y luego el 8 con el meñique. Pisa justo detrás de cada traste y mantén el índice apoyado.',
      'Toca una sola vez con la púa y procura que las tres notas duren lo mismo.',
    ],
    check: 'Escucha Mi, Fa♯ y Sol. Las notas ligadas deben sonar con claridad aunque no vuelvas a pulsar.',
    steps: [
      { tab: '5', fret: 5, note: 'Mi', tip: 'Pisa el traste 5 con el índice y pulsa la segunda cuerda.' },
      { tab: 'h7', fret: 7, note: 'Fa♯', tip: 'Golpea el traste 7 con el anular mientras el índice sigue apoyado.' },
      { tab: 'h8', fret: 8, note: 'Sol', tip: 'Golpea el traste 8 con el meñique y deja que la nota suene.' },
    ],
  },
  {
    id: 'pull-offs', label: 'Pull-offs', icon: 'pull', string: 2,
    subtitle: 'Baja de nota al soltar el dedo',
    theory: 'El pull-off es un ligado descendente. Al retirar un dedo, roza ligeramente la cuerda para que siga vibrando sobre el traste inferior que ya tienes pisado.',
    notation: '8p7p5', key: 'p = ligado descendente',
    practice: [
      'Prepara los trastes 5, 7 y 8 de la segunda cuerda con índice, anular y meñique.',
      'Pulsa el 8 y retira el meñique con un roce ligero para que suene el 7.',
      'Retira el anular del mismo modo. Mantén el índice en el 5 hasta el final.',
    ],
    check: 'Escucha Sol, Fa♯ y Mi. Si una nota se apaga, comprueba que el traste de destino siga bien pisado.',
    steps: [
      { tab: '8', fret: 8, note: 'Sol', tip: 'Pulsa con los tres dedos preparados. Al inicio debe sonar el traste 8.' },
      { tab: 'p7', fret: 7, note: 'Fa♯', tip: 'Suelta el meñique con un roce leve para que suene el traste 7.' },
      { tab: 'p5', fret: 5, note: 'Mi', tip: 'Retira el anular con el mismo gesto. Deja el índice apoyado en el traste 5.' },
    ],
  },
  {
    id: 'vibrato', label: 'Vibrato', icon: 'vibrato', string: 3,
    subtitle: 'Dale movimiento a una nota sostenida',
    theory: 'El vibrato de guitarra varía ligeramente la altura de una nota sostenida. Estira y suelta la cuerda con un movimiento pequeño y regular, volviendo a la altura original en cada ciclo.',
    notation: '7~~~~', key: '~ = aplicar vibrato a la nota que ya está sonando',
    practice: [
      'Pulsa el traste 7 de la tercera cuerda con el anular y deja sonar un Re estable durante un pulso.',
      'Mueve la muñeca suavemente para estirar y devolver la cuerda varias veces, sin volver a pulsarla.',
      'Mantén un recorrido corto y parejo. Prueba al 50% para distinguir cada oscilación.',
    ],
    check: 'Primero oirás un Re estable y luego esa misma nota con vibrato. La altura debe volver al Re en cada oscilación.',
    steps: [
      { tab: '7', fret: 7, note: 'Re', tip: 'Pulsa la tercera cuerda en el traste 7 y deja sonar el Re estable.' },
      { tab: '~', fret: 7, note: 'Re', tip: 'Sin cambiar de traste, estira y suelta la cuerda en ciclos cortos y regulares.' },
    ],
  },
];

export const guitarSections = [
  { id: 'escalas', label: 'Notas y escalas', icon: 'scale' },
  { id: 'ajustes', label: 'Ajustes de vista', icon: 'sliders' },
  { id: 'afinacion', label: 'Afinación', icon: 'tuning' },
  { id: 'diapason', label: 'Diapasón', icon: 'frets' },
  { id: 'acordes', label: 'Acordes', icon: 'chord' },
  { id: 'memoria', label: 'Memoria del diapasón', icon: 'spark' },
  { id: 'rasgueo', label: 'Cambios y rasgueo', icon: 'pulse' },
  { id: 'progresion', label: 'Forma tu progresión', icon: 'note' },
  { id: 'lectura', label: 'Cómo leer el diapasón', icon: 'book' },
  { id: 'modos', label: 'Modos griegos', icon: 'wave' },
  ...guitarTechniques.map(({ id, label, icon }) => ({ id, label, icon })),
];
