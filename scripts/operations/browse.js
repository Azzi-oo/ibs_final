import { transaction, jsonRequest } from '../transactions.js';
import { mainUrl } from '../settings.js';

export const name = '_UC01_Просмотр_каталога';
const catalog = mainUrl + '/catalog/api/v1';

export function browse({ categoryId, productId }) {
  return transaction(name, () => {
    const listed = transaction('UC01_01_Список_категорий', () => {
      const categories = jsonRequest('GET /categories', 'GET', catalog + '/categories');
      return Array.isArray(categories) && categories.some((category) => category.categoryId === categoryId);
    });
    if (!listed) return false;

    return transaction('UC01_02_Карточка_товара', () => {
      const product = jsonRequest('GET /products/:id', 'GET', catalog + '/products/' + productId);
      return product?.productId === productId && product.categoryId === categoryId && Boolean(product.productName);
    });
  });
}
