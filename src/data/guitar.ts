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
];

export const guitarSections = [
  { id: 'escalas', label: 'Notas y escalas', icon: 'scale' },
  { id: 'ajustes', label: 'Ajustes de vista', icon: 'sliders' },
  { id: 'afinacion', label: 'Afinación', icon: 'tuning' },
  { id: 'diapason', label: 'Diapasón', icon: 'frets' },
  { id: 'acordes', label: 'Acordes', icon: 'chord' },
  { id: 'lectura', label: 'Cómo leer el diapasón', icon: 'book' },
  { id: 'modos', label: 'Modos griegos', icon: 'wave' },
  ...guitarTechniques.map(({ id, label, icon }) => ({ id, label, icon })),
];
