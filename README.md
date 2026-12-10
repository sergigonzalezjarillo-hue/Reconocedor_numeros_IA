# ✍️ Reconocedor de Números con IA (CNN + TensorFlow.js)

![TensorFlow](https://img.shields.io/badge/TensorFlow-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)
![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)

Aplicación web capaz de reconocer dígitos escritos a mano (`0` al `9`) en tiempo real tanto dibujando sobre un lienzo interactivo como subiendo una fotografía real. Todo el modelo de Inteligencia Artificial se ejecuta **100 % en el navegador del usuario**, sin servidores backend ni APIs externas.

🚀 **[Probar aplicación en vivo](https://sergigonzalezjarillo-hue.github.io/Reconocedor_numeros_IA/)**

---

## ✨ Características principales

- **Pizarra táctil y de ratón:** Dibujo fluido mediante `Pointer Events` compatible con ordenador y dispositivos móviles.
- **Reconocimiento desde fotografías reales:** Permite subir una foto o hacerla directamente con la cámara del móvil; el sistema limpia automáticamente las sombras del papel y adapta el contraste.
- **Visor *"Lo que ve la IA"* (`28×28` px):** Muestra en tiempo real la matriz exacta normalizada y centrada que recibe la red neuronal.
- **Panel de probabilidades en vivo:** Barras de confianza dinámicas para cada dígito del `0` al `9`.
- **Ejecución 100 % Client-Side:** Inferencia local acelerada por WebGL mediante TensorFlow.js.

---

## 🧠 Arquitectura y funcionamiento técnico

1. **Entrenamiento del modelo (Python + TensorFlow/Keras):**
   - Red Neuronal Convolucional (CNN) entrenada en Google Colab con el dataset **MNIST** (70.000 imágenes de `28×28` px en escala de grises), alcanzando **~99 % de precisión** en validación.
   - Exportación directa de arquitectura y pesos binarios (`model.json` + `.bin`) para su consumo en navegador.

2. **Pipeline de Visión Artificial en JavaScript:**
   - **Procesado de fotos:** Conversión a luminancia, detección automática de fondo claro/oscuro mediante muestreo de bordes, inversión de color y umbralización para eliminar ruido de iluminación.
   - **Normalización estilo MNIST:** Cálculo del *bounding box* del trazo, escalado proporcional a `20×20` px y centrado por **centro de masa** dentro de una matriz de `28×28` px.

3. **Inferencia y gestión de memoria (TensorFlow.js):**
   - Conversión del lienzo a tensor `[1, 28, 28, 1]` normalizado entre `0.0` y `1.0` dentro de bloques `tf.tidy()` para liberar tensores en GPU tras cada predicción.

---

## 📂 Estructura del proyecto

```text
Reconocedor_numeros_IA/
├── modelo_web/
│   ├── model.json              # Topología de la red neuronal
│   └── group1-shard1of1.bin    # Pesos entrenados en float32
├── index.html                  # Estructura y carga de TensorFlow.js
├── styles.css                  # Interfaz responsive y barras de probabilidad
├── app.js                      # Visión artificial, dibujo e inferencia
└── README.md
