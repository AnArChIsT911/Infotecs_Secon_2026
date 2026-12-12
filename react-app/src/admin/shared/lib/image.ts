// @ts-nocheck
/* Чтение изображения в data URL с разумным сжатием. */

export function imageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Файл не выбран."));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error("Файл больше 12 МБ."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Ошибка чтения файла."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (!dataUrl) {
        reject(new Error("Пустой файл."));
        return;
      }
      if (file.type === "image/svg+xml" || file.size < 120 * 1024) {
        resolve(dataUrl);
        return;
      }
      const image = new Image();
      image.onerror = () => reject(new Error("Браузер не смог прочитать изображение."));
      image.onload = () => {
        const max = 1280;
        const ratio = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
