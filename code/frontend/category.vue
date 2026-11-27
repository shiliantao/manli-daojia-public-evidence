<template>
  <view class="container">
    <view class="search-bar" @tap="goSearch">
      <text>🔍</text>
      <text class="placeholder">搜索全部分类商品</text>
    </view>

    <!-- 分类标签：8 个以内换行平铺，超过 8 个单行横向滑动 -->
    <scroll-view v-if="topCategories.length > 8" scroll-x enhanced :show-scrollbar="false" class="cat-chips-scroll">
      <view
        v-for="cat in topCategories" :key="cat.id"
        class="chip chip-scroll" :class="{ 'chip-active': activeCat === cat.id }"
        @tap="activeCat = cat.id"
      >{{ shortName(cat.name) }}</view>
    </scroll-view>
    <view v-else class="cat-chips">
      <view
        v-for="cat in topCategories" :key="cat.id"
        class="chip" :class="{ 'chip-active': activeCat === cat.id }"
        @tap="activeCat = cat.id"
      >{{ shortName(cat.name) }}</view>
    </view>

    <view class="between">
      <text class="section-title">{{ currentName }}</text>
      <text class="green more" @tap="goList">查看全部 ›</text>
    </view>

    <view class="sub-grid">
      <view
        v-for="sub in currentSubs" :key="sub.id"
        class="sub-item" @tap="goSubList(sub)"
      >
        <image class="sub-img" :src="imgOf(sub.img)" mode="aspectFill" />
        <text class="sub-name">{{ sub.name }}</text>
      </view>
    </view>

    <view class="ranking-section">
      <view class="between ranking-heading"><text class="section-title">销量排行</text><text class="green ranking-more" @tap="goRanking">按销量查看 ›</text></view>
      <view v-if="salesRanking.length" class="ranking-list"><view v-for="(product, index) in salesRanking" :key="product.id" class="ranking-item" @tap="goProduct(product.id)"><text class="ranking-index">{{ index + 1 }}</text><image class="ranking-img" :src="imgOf(product.img)" mode="aspectFill" /><view class="ranking-info"><text class="ranking-name">{{ product.name }}</text><text class="ranking-sales">本周已售 {{ product.weekSold || 0 }} 件</text></view><text class="ranking-price">¥{{ formatPrice(product.price) }}</text></view></view>
      <view v-else class="ranking-empty">当前分类暂无可排行商品</view>
    </view>

    <view class="cat-banner">
      <image class="cat-banner-img" src="/static/media/greens.jpg" mode="aspectFill" />
      <view class="cat-banner-shade">
        <view class="cat-banner-title">今日蔬菜鲜达</view>
        <view class="cat-banner-sub">基地直供 · 限售当日</view>
      </view>
    </view>
  </view>
</template>

<script>
import { fmtPrice, imgOf } from '../../common/format'
import { call } from '../../common/api'
export default {
  data() {
    return { categories: [], products: [], activeCat: '' }
  },
  computed: {
    // 顶部标签只展示顶级分类，子分类在下方宫格进入
    topCategories() {
      return this.categories.filter(item => !item.parentId)
    },
    currentName() {
      const cat = this.categories.find(c => c.id === this.activeCat)
      return cat ? cat.name : ''
    },
    currentSubs() {
      const children = this.categories.filter(item => item.parentId === this.activeCat)
      const current = this.categories.find(item => item.id === this.activeCat)
      return children.length ? children : current ? [current] : []
    },
    categoryProducts() {
      const ids = [this.activeCat, ...this.currentSubs.map(item => item.id)]
      return this.products.filter(item => ids.includes(item.cat))
    },
    // 销量排行按周销量排（每周一自动清零重计），周销量相同再比总销量
    salesRanking() {
      return this.categoryProducts.slice().sort((a, b) => ((b.weekSold || 0) - (a.weekSold || 0)) || ((b.sold || 0) - (a.sold || 0))).slice(0, 3)
    }
  },
  async onShow() {
    try {
      const data = await call('getHome')
      this.categories = data.categories
      this.products = data.products
      if (!this.activeCat && this.topCategories.length) this.activeCat = this.topCategories[0].id
      this.$store.setProducts(data.products)
    } catch (error) {
      uni.showToast({ title: error.message, icon: 'none' })
    }
  },
  methods: {
    imgOf,
    formatPrice: fmtPrice,
    shortName(name) {
      const short = String(name || '').replace('时令', '').replace('新鲜', '').replace('肉禽蛋品', '肉蛋').replace('水产海鲜', '水产').replace('米面粮油', '粮油')
      return short.length > 4 ? short.slice(0, 4) : short
    },
    goSearch() { uni.navigateTo({ url: '/pages/search/search' }) },
    goList() {
      uni.navigateTo({ url: '/pages/product-list/product-list?cat=' + this.activeCat + '&title=' + this.currentName })
    },
    // 点二级分类宫格进入真正的二级分类商品列表
    goSubList(sub) {
      uni.navigateTo({ url: '/pages/product-list/product-list?cat=' + sub.id + '&title=' + sub.name })
    },
    goRanking() {
      uni.navigateTo({ url: '/pages/product-list/product-list?cat=' + this.activeCat + '&title=' + this.currentName + '销量排行&sort=销量' })
    },
    goProduct(id) { uni.navigateTo({ url: '/pages/product-detail/product-detail?id=' + id }) }
  }
}
</script>

<style scoped>
.search-bar {
  display: flex; align-items: center; background: #FFFFFF;
  border-radius: 999rpx; height: 80rpx; padding: 0 28rpx; margin-bottom: 24rpx;
}
.placeholder { color: #7B7D72; font-size: 24rpx; margin-left: 12rpx; }
.cat-chips {
  display: flex; flex-wrap: wrap; align-items: center;
  gap: 16rpx 12rpx; margin: 4rpx 0 12rpx;
}
.cat-chips .chip {
  margin-right: 0; padding: 12rpx 24rpx; line-height: 1.5;
}
.cat-chips-scroll { white-space: nowrap; margin: 4rpx 0 12rpx; }
.cat-chips-scroll .chip-scroll {
  display: inline-block; margin-right: 12rpx; padding: 12rpx 24rpx; line-height: 1.5;
}
.more { font-size: 22rpx; margin-top: 36rpx; }
.sub-grid { display: flex; flex-wrap: wrap; justify-content: flex-start; column-gap: 2.75%; }
.sub-item { width: 31.5%; margin-bottom: 24rpx; }
.sub-img { width: 100%; height: 200rpx; border-radius: 20rpx; }
.sub-name { display: block; font-size: 24rpx; font-weight: bold; margin-top: 10rpx; }
.ranking-section { margin: 8rpx 0 24rpx; padding: 24rpx; background: #FFFFFF; border-radius: 24rpx; }
.ranking-heading { margin-bottom: 12rpx; }
.ranking-more { font-size: 22rpx; }
.ranking-item { display: flex; align-items: center; gap: 16rpx; padding: 16rpx 0; border-bottom: 1rpx solid #F0F1EC; }
.ranking-item:last-child { border-bottom: 0; }
.ranking-index { width: 32rpx; color: #175C3B; font-size: 28rpx; font-weight: bold; text-align: center; }
.ranking-img { width: 88rpx; height: 88rpx; flex-shrink: 0; border-radius: 16rpx; }
.ranking-info { min-width: 0; flex: 1; }
.ranking-name { display: block; overflow: hidden; color: #173B2C; font-size: 26rpx; white-space: nowrap; text-overflow: ellipsis; }
.ranking-sales { display: block; margin-top: 8rpx; color: #7B7D72; font-size: 22rpx; }
.ranking-price { color: #F0442E; font-size: 26rpx; font-weight: bold; }
.ranking-empty { padding: 32rpx 0; color: #7B7D72; font-size: 24rpx; text-align: center; }
.cat-banner { position: relative; height: 260rpx; border-radius: 24rpx; overflow: hidden; margin-top: 12rpx; }
.cat-banner-img { width: 100%; height: 100%; }
.cat-banner-shade { position: absolute; inset: 0; background: rgba(23,59,43,0.5); padding: 40rpx; }
.cat-banner-title { color: #FFFFFF; font-size: 38rpx; font-weight: bold; }
.cat-banner-sub { color: #FFFFFF; font-size: 24rpx; margin-top: 12rpx; }
</style>
