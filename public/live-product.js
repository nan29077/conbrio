// 소개 상품을 지정하기 전에는 해당 가맹점에서 볼 수 있는 첫 편성 상품을 표시한다.
export function miniPlayerProduct(broadcast, products) {
  const ids = broadcast.featuredProduct ? [broadcast.featuredProduct] : broadcast.productIds || [];
  for (const id of ids) {
    const product = products.find(item => item.id === id);
    if (product) return product;
  }
}
