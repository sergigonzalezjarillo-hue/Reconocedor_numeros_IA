const pizarraPrincipal = document.getElementById("pizarraPrincipal");
const contextoPizarra = pizarraPrincipal.getContext("2d", { willReadFrequently: true });

const pizarraMini = document.getElementById("pizarraMini");
const contextoMini = pizarraMini.getContext("2d");

const resultadoPrediccion = document.getElementById("resultadoPrediccion");
const botonPredecir = document.getElementById("botonPredecir");
const botonLimpiar = document.getElementById("botonLimpiar");
const entradaFoto = document.getElementById("entradaFoto");
const listaProbabilidades = document.getElementById("listaProbabilidades");

let modeloNeuronal = null;
let estaDibujando = false;

function crearBarrasProbabilidad() {
  listaProbabilidades.innerHTML = "";
  for (let digito = 0; digito < 10; digito++) {
    const fila = document.createElement("div");
    fila.className = "filaProbabilidad";
    fila.id = `fila-${digito}`;
    fila.innerHTML = `
      <span>${digito}</span>
      <div class="barraFondo">
        <div class="barraRelleno" id="barra-${digito}"></div>
      </div>
      <span id="porcentaje-${digito}">0.0%</span>
    `;
    listaProbabilidades.appendChild(fila);
  }
}

function actualizarBarras(probabilidades, indiceGanador) {
  for (let i = 0; i < 10; i++) {
    const fila = document.getElementById(`fila-${i}`);
    const barra = document.getElementById(`barra-${i}`);
    const texto = document.getElementById(`porcentaje-${i}`);
    const valor = probabilidades ? probabilidades[i] * 100 : 0;

    barra.style.width = `${valor.toFixed(1)}%`;
    texto.textContent = `${valor.toFixed(1)}%`;
    fila.classList.toggle("ganadora", probabilidades !== null && i === indiceGanador);
  }
}

function limpiarPizarra() {
  contextoPizarra.fillStyle = "#000000";
  contextoPizarra.fillRect(0, 0, pizarraPrincipal.width, pizarraPrincipal.height);

  contextoMini.fillStyle = "#000000";
  contextoMini.fillRect(0, 0, 28, 28);

  entradaFoto.value = "";
  actualizarBarras(null, -1);
  resultadoPrediccion.textContent = modeloNeuronal
    ? "Dibuja o sube una foto"
    : "Cargando modelo de IA...";
}

contextoPizarra.lineWidth = 22;
contextoPizarra.lineCap = "round";
contextoPizarra.lineJoin = "round";
contextoPizarra.strokeStyle = "#FFFFFF";

crearBarrasProbabilidad();
limpiarPizarra();

async function inicializarModelo() {
  try {
    modeloNeuronal = await tf.loadLayersModel("./modelo_web/model.json");
    resultadoPrediccion.textContent = "Modelo listo. Dibuja o sube una foto";
  } catch (error) {
    resultadoPrediccion.textContent = "Error al cargar ./modelo_web/model.json";
    console.error(error);
  }
}

inicializarModelo();

// Eventos de dibujo manual
pizarraPrincipal.addEventListener("pointerdown", (evento) => {
  estaDibujando = true;
  contextoPizarra.beginPath();
  contextoPizarra.moveTo(evento.offsetX, evento.offsetY);
});

pizarraPrincipal.addEventListener("pointermove", (evento) => {
  if (!estaDibujando) return;
  contextoPizarra.lineTo(evento.offsetX, evento.offsetY);
  contextoPizarra.stroke();
});

pizarraPrincipal.addEventListener("pointerup", () => {
  if (!estaDibujando) return;
  estaDibujando = false;
  if (modeloNeuronal) predecirNumero();
});

pizarraPrincipal.addEventListener("pointerleave", () => {
  estaDibujando = false;
});

botonLimpiar.addEventListener("click", limpiarPizarra);
botonPredecir.addEventListener("click", predecirNumero);

// Subida y limpieza automática de fotos reales
entradaFoto.addEventListener("change", (evento) => {
  const archivo = evento.target.files[0];
  if (!archivo) return;

  const urlTemporal = URL.createObjectURL(archivo);
  const imagen = new Image();

  imagen.onload = () => {
    procesarFotoSubida(imagen);
    URL.revokeObjectURL(urlTemporal);
    if (modeloNeuronal) predecirNumero();
  };

  imagen.src = urlTemporal;
});

function procesarFotoSubida(imagen) {
  const tamanoCanvas = pizarraPrincipal.width;
  const escala = Math.min(tamanoCanvas / imagen.width, tamanoCanvas / imagen.height);
  const anchoEscalado = Math.round(imagen.width * escala);
  const altoEscalado = Math.round(imagen.height * escala);

  // Canvas temporal para analizar los píxeles de la foto
  const canvasTemporal = document.createElement("canvas");
  canvasTemporal.width = anchoEscalado;
  canvasTemporal.height = altoEscalado;
  const ctxTemp = canvasTemporal.getContext("2d");
  ctxTemp.drawImage(imagen, 0, 0, anchoEscalado, altoEscalado);

  const imgData = ctxTemp.getImageData(0, 0, anchoEscalado, altoEscalado);
  const pixeles = imgData.data;
  const totalPixeles = anchoEscalado * altoEscalado;
  const grises = new Float32Array(totalPixeles);

  // 1. Convertir a escala de grises y medir el brillo medio de los bordes
  let sumaBordes = 0;
  let contadorBordes = 0;

  for (let y = 0; y < altoEscalado; y++) {
    for (let x = 0; x < anchoEscalado; x++) {
      const idx = y * anchoEscalado + x;
      const p = idx * 4;
      const luminancia = 0.299 * pixeles[p] + 0.587 * pixeles[p + 1] + 0.114 * pixeles[p + 2];
      grises[idx] = luminancia;

      if (x === 0 || x === anchoEscalado - 1 || y === 0 || y === altoEscalado - 1) {
        sumaBordes += luminancia;
        contadorBordes++;
      }
    }
  }

  // 2. Si el fondo (los bordes) es claro, invertir para que quede fondo negro y trazo blanco
  const fondoEsClaro = (sumaBordes / contadorBordes) > 127;
  let minVal = 255;
  let maxVal = 0;

  for (let i = 0; i < totalPixeles; i++) {
    if (fondoEsClaro) grises[i] = 255 - grises[i];
    if (grises[i] < minVal) minVal = grises[i];
    if (grises[i] > maxVal) maxVal = grises[i];
  }

  // 3. Estirar contraste y limpiar sombras del papel (umbralización)
  const rango = Math.max(1, maxVal - minVal);
  for (let i = 0; i < totalPixeles; i++) {
    const normalizado = ((grises[i] - minVal) / rango) * 255;
    // Todo lo que sea ruido gris del papel (< 115) pasa a negro puro (0)
    const limpio = normalizado < 115 ? 0 : Math.min(255, (normalizado - 115) * 1.85);

    const p = i * 4;
    pixeles[p] = limpio;
    pixeles[p + 1] = limpio;
    pixeles[p + 2] = limpio;
    pixeles[p + 3] = 255;
  }

  ctxTemp.putImageData(imgData, 0, 0);

  // 4. Volcar la foto ya limpia y centrada en la pizarra principal
  contextoPizarra.fillStyle = "#000000";
  contextoPizarra.fillRect(0, 0, tamanoCanvas, tamanoCanvas);

  const offsetX = Math.floor((tamanoCanvas - anchoEscalado) / 2);
  const offsetY = Math.floor((tamanoCanvas - altoEscalado) / 2);
  contextoPizarra.drawImage(canvasTemporal, offsetX, offsetY);
}

// Recorta el dibujo, lo escala a 20x20 y lo centra en 28x28 por centro de masa
function prepararImagenMNIST() {
  const ancho = pizarraPrincipal.width;
  const alto = pizarraPrincipal.height;
  const datosImagen = contextoPizarra.getImageData(0, 0, ancho, alto).data;

  let minX = ancho;
  let minY = alto;
  let maxX = 0;
  let maxY = 0;
  let sumaX = 0;
  let sumaY = 0;
  let masaTotal = 0;

  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const intensidad = datosImagen[(y * ancho + x) * 4];
      if (intensidad > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumaX += x * intensidad;
        sumaY += y * intensidad;
        masaTotal += intensidad;
      }
    }
  }

  if (masaTotal === 0) return false;

  const anchoRecorte = maxX - minX + 1;
  const altoRecorte = maxY - minY + 1;
  const escala = 20 / Math.max(anchoRecorte, altoRecorte);

  const nuevoAncho = anchoRecorte * escala;
  const nuevoAlto = altoRecorte * escala;

  const centroMasaX = sumaX / masaTotal;
  const centroMasaY = sumaY / masaTotal;

  let destinoX = 14 - (centroMasaX - minX) * escala;
  let destinoY = 14 - (centroMasaY - minY) * escala;

  destinoX = Math.max(1, Math.min(27 - nuevoAncho, destinoX));
  destinoY = Math.max(1, Math.min(27 - nuevoAlto, destinoY));

  contextoMini.fillStyle = "#000000";
  contextoMini.fillRect(0, 0, 28, 28);
  contextoMini.drawImage(
    pizarraPrincipal,
    minX,
    minY,
    anchoRecorte,
    altoRecorte,
    destinoX,
    destinoY,
    nuevoAncho,
    nuevoAlto
  );

  return true;
}

async function predecirNumero() {
  if (!modeloNeuronal) return;

  const hayDibujo = prepararImagenMNIST();
  if (!hayDibujo) {
    resultadoPrediccion.textContent = "La pizarra está vacía";
    return;
  }

  const tensorEntrada = tf.tidy(() => {
    const imagenGris = tf.browser.fromPixels(pizarraMini, 1);
    const imagenNormalizada = imagenGris.div(255.0);
    return imagenNormalizada.expandDims(0);
  });

  const prediccion = modeloNeuronal.predict(tensorEntrada);
  const probabilidades = await prediccion.data();

  tensorEntrada.dispose();
  prediccion.dispose();

  let numeroGanador = 0;
  let probabilidadMaxima = probabilidades[0];

  for (let i = 1; i < probabilidades.length; i++) {
    if (probabilidades[i] > probabilidadMaxima) {
      probabilidadMaxima = probabilidades[i];
      numeroGanador = i;
    }
  }

  actualizarBarras(probabilidades, numeroGanador);
  const porcentaje = (probabilidadMaxima * 100).toFixed(1);
  resultadoPrediccion.textContent = `Predicción: ${numeroGanador} (${porcentaje}%)`;
}

botonLimpiar.addEventListener("click", limpiarPizarra);
botonPredecir.addEventListener("click", predecirNumero);

// Recorta el dibujo, lo escala a 20x20 y lo centra en 28x28 por centro de masa (estándar MNIST)
function prepararImagenMNIST() {
  const ancho = pizarraPrincipal.width;
  const alto = pizarraPrincipal.height;
  const datosImagen = contextoPizarra.getImageData(0, 0, ancho, alto).data;

  let minX = ancho;
  let minY = alto;
  let maxX = 0;
  let maxY = 0;
  let sumaX = 0;
  let sumaY = 0;
  let masaTotal = 0;

  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const intensidad = datosImagen[(y * ancho + x) * 4];
      if (intensidad > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumaX += x * intensidad;
        sumaY += y * intensidad;
        masaTotal += intensidad;
      }
    }
  }

  if (masaTotal === 0) return false;

  const anchoRecorte = maxX - minX + 1;
  const altoRecorte = maxY - minY + 1;
  const escala = 20 / Math.max(anchoRecorte, altoRecorte);

  const nuevoAncho = anchoRecorte * escala;
  const nuevoAlto = altoRecorte * escala;

  const centroMasaX = sumaX / masaTotal;
  const centroMasaY = sumaY / masaTotal;

  let destinoX = 14 - (centroMasaX - minX) * escala;
  let destinoY = 14 - (centroMasaY - minY) * escala;

  destinoX = Math.max(1, Math.min(27 - nuevoAncho, destinoX));
  destinoY = Math.max(1, Math.min(27 - nuevoAlto, destinoY));

  contextoMini.fillStyle = "#000000";
  contextoMini.fillRect(0, 0, 28, 28);
  contextoMini.drawImage(
    pizarraPrincipal,
    minX,
    minY,
    anchoRecorte,
    altoRecorte,
    destinoX,
    destinoY,
    nuevoAncho,
    nuevoAlto
  );

  return true;
}

async function predecirNumero() {
  if (!modeloNeuronal) return;

  const hayDibujo = prepararImagenMNIST();
  if (!hayDibujo) {
    resultadoPrediccion.textContent = "La pizarra está vacía";
    return;
  }

  const tensorEntrada = tf.tidy(() => {
    const imagenGris = tf.browser.fromPixels(pizarraMini, 1);
    const imagenNormalizada = imagenGris.div(255.0);
    return imagenNormalizada.expandDims(0);
  });

  const prediccion = modeloNeuronal.predict(tensorEntrada);
  const probabilidades = await prediccion.data();

  tensorEntrada.dispose();
  prediccion.dispose();

  let numeroGanador = 0;
  let probabilidadMaxima = probabilidades[0];

  for (let i = 1; i < probabilidades.length; i++) {
    if (probabilidades[i] > probabilidadMaxima) {
      probabilidadMaxima = probabilidades[i];
      numeroGanador = i;
    }
  }

  actualizarBarras(probabilidades, numeroGanador);
  const porcentaje = (probabilidadMaxima * 100).toFixed(1);
  resultadoPrediccion.textContent = `Predicción: ${numeroGanador} (${porcentaje}%)`;
}