import { transaction, jsonRequest } from '../transactions.js';
import { mainUrl } from '../settings.js';

export const name = '_UC02_Поиск_товаров';

export function search(term) {
  return transaction(name, () => transaction('UC02_01_Результаты_поиска', () => {
    const response = jsonRequest('GET /products/search', 'GET',
      mainUrl + '/catalog/api/v1/products/search?name=' + encodeURIComponent(term) + '&quantityPerEachCategory=5');
    return Array.isArray(response) && response.some((category) =>
      category.products?.some((product) => typeof product.productName === 'string' &&
        product.productName.toLowerCase().includes(term.toLowerCase())));
  }));
}
