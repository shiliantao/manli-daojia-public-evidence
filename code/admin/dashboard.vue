<template>
  <view class="fix-top-window">
    <view class="uni-header"><uni-stat-breadcrumb class="uni-stat-breadcrumb-on-phone" /><view class="uni-sub-title">满利到家经营工作台</view></view>
    <view class="uni-container">
      <view v-if="errorMessage" class="notice" @click="loadData">{{ errorMessage }}，点击重试</view>
      <block v-if="isSalesman">
        <view class="metric-grid">
          <view v-for="item in metrics" :key="item.label" class="metric-card"><view class="metric-label">{{ item.label }}</view><view class="metric-value">{{ item.value }}</view></view>
        </view>
        <view class="panel">
          <view class="panel-title">本人业绩趋势</view>
          <uni-table border stripe emptyText="暂无业绩"><uni-tr><uni-th>日期</uni-th><uni-th>订单数</uni-th><uni-th>销售额</uni-th></uni-tr><uni-tr v-for="row in salesmanData.trend || []" :key="row.date"><uni-td>{{ row.date }}</uni-td><uni-td>{{ row.orders }}</uni-td><uni-td>{{ money(row.sales) }}</uni-td></uni-tr></uni-table>
        </view>
        <view class="panel">
          <view class="panel-title">本人授权区域</view>
          <view v-if="!regionRows.length" class="empty">暂无有效授权区域</view>
          <view v-for="item in regionRows" :key="item._id" class="region-row" :style="{ paddingLeft: `${item.depth * 20 + 8}px` }"><text>{{ item.path || item.name }}</text><text class="region-type">{{ typeText(item.type) }}</text></view>
        </view>
      </block>
      <block v-else>
        <view class="date-bar">
          <text class="date-label">营业日期</text>
          <uni-datetime-picker v-model="queryDate" type="date" :clear-icon="false" class="date-picker" @change="loadData" />
          <button v-if="!isToday" size="mini" @click="backToday">回到今天</button>
        </view>
        <view class="metric-grid"><view v-for="item in metrics" :key="item.label" class="metric-card" :class="{ 'metric-action': item.path }" @click="openMetric(item)"><view class="metric-label">{{ item.label }}</view><view class="metric-value">{{ item.value }}</view><view v-if="item.detail" class="metric-detail">{{ item.detail }}</view></view></view>
        <view class="panel"><view class="panel-title">业务入口</view><view class="entry-grid"><view v-for="entry in entries" :key="entry.resource" class="entry" @click="go(entry)">{{ entry.title }}<text>›</text></view></view></view>
      </block>
    </view>
    <!-- #ifndef H5 --><fix-window /><!-- #endif -->
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
const co = uniCloud.importObject('manli-admin-co')
const metrics = ref([])
const errorMessage = ref('')
const isSalesman = ref(false)
const salesmanData = ref({ trend: [] })
const regionRows = ref([])
// 营业日期：默认今天（东八区），可查询任意一天
function todayText() {
  const now = new Date(Date.now() + 8 * 3600000)
  return now.toISOString().slice(0, 10)
}
const queryDate = ref(todayText())
const isToday = computed(() => queryDate.value === todayText())
function backToday() { queryDate.value = todayText(); loadData() }
const entries = [
  { title: '订单管理', resource: 'orders' }, { title: '商品列表', path: '/pages/business/products' },
  { title: '仓库作业', path: '/pages/business/resource?resource=warehouse&tab=warehouseTasks&title=仓库作业' }, { title: '配送管理', path: '/pages/business/resource?resource=delivery&tab=deliveryTasks&title=配送管理' },
  { title: '售后管理', resource: 'afterSales' }, { title: '客服工作台', path: '/pages/business/service-desk' },
  { title: '经营统计', path: '/pages/business/stats' }, { title: '业务配置', resource: 'configs' }
]
function money(value) { return '¥' + (Number(value || 0) / 100).toFixed(2) }
function typeText(type) { return { county_city: '市级', street: '街道', residential: '小区', town: '镇', township: '乡', natural_village: '村级采样点' }[type] || type || '' }
function flattenTree(tree) {
  const result = []
  function visit(item, depth) { result.push({ ...item, depth }); (item.children || []).forEach(child => visit(child, depth + 1)) }
  ;(tree || []).forEach(item => visit(item, 0))
  return result
}
async function loadData() {
  errorMessage.value = ''
  try {
    const roles = uniCloud.getCurrentUserInfo().role || []
    isSalesman.value = roles.includes('SALESMAN') && !roles.some(role => ['admin', 'SUPER_ADMIN', 'SUB_ADMIN'].includes(role))
    if (isSalesman.value) {
      const result = await co.salesmanDashboard({})
      const data = result.data
      salesmanData.value = data
      regionRows.value = flattenTree(data.tree)
      metrics.value = [{ label: '本人销售额', value: money(data.sales) }, { label: '本人订单数', value: data.orderCount }, { label: '授权区域数', value: data.regionCount }]
      return
    }
    const result = await co.dashboard({ date: queryDate.value })
    const data = result.data
    // 「今日」前缀只在看今天时出现；查历史日期显示「当日」，待处理类指标是当前积压、与所选日期无关
    const day = isToday.value ? '今日' : '当日'
    const statsLink = `/pages/business/stats?date=${queryDate.value}`
    const ordersLink = `/pages/business/resource?resource=orders&title=订单管理`
    metrics.value = [
      { label: `${day}销售额`, value: money(data.todaySales), path: statsLink },
      { label: `${day}订单`, value: data.todayOrders, detail: `只看 ${queryDate.value} 支付的订单`, path: `${ordersLink}&date=${queryDate.value}` },
      { label: '待处理订单', value: data.pendingOrders, detail: '已支付待履约，与所选日期无关', path: `${ordersLink}&status=pending_fulfillment` },
      { label: '配送异常', value: data.deliveryExceptions, detail: '未关闭的异常工单', path: '/pages/business/resource?resource=exceptions&title=异常工单&status=not_closed' },
      { label: '待处理售后', value: data.pendingAfterSales, detail: '待审核+处理中，与所选日期无关', path: '/pages/business/resource?resource=afterSales&title=售后管理&status=pending_all' },
      { label: `${day}新增用户`, value: data.newUsers, detail: '默认看当天注册，可换日期查历史', path: `/pages/business/resource?resource=users&title=客户管理&date=${queryDate.value}` },
      {
        label: '打印异常', value: data.printExceptions || 0,
        detail: `${data.printOfflineDevices || 0} 台离线 · ${(data.printLongWaiting || 0) + (data.printStuckTasks || 0)} 个滞留 · ${day}失败 ${data.printFailed || 0}`,
        path: '/pages/business/resource?resource=printTasks&title=打印任务'
      }
    ]
  } catch (error) { errorMessage.value = error.message || '工作台加载失败' }
}
function go(entry) {
  const url = entry.path || `/pages/business/resource?resource=${entry.resource}&title=${encodeURIComponent(entry.title)}`
  uni.navigateTo({ url })
}
function openMetric(item) { if (item.path) go(item) }
onShow(loadData)
</script>

<style scoped>
.notice { padding: 16px; color: #b42318; background: #fef0f0; border: 1px solid #f5d5d1; border-radius: 8px; margin-bottom: 16px; }
.date-bar { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.date-label { color: #748078; font-size: 14px; }
.date-picker { width: 170px; }
.metric-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.metric-card { padding: 24px; background: #fff; border-radius: 12px; border: 1px solid #dfe7e1; box-shadow: 0 1px 2px rgba(37, 55, 44, 0.04); }
.metric-card:first-child { background: #175c3b; border-color: #175c3b; }
.metric-label { color: #748078; font-size: 14px; }
.metric-value { color: #25372c; font-size: 30px; font-weight: 500; font-variant-numeric: tabular-nums; margin-top: 12px; }
.metric-card:first-child .metric-label { color: #d8e6dc; }
.metric-card:first-child .metric-value { color: #fff; }
.metric-action { cursor: pointer; transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.metric-action:hover { background: #f4f7f4; border-color: #9fb8a7; }
.metric-detail { color: #748078; font-size: 12px; margin-top: 8px; }
.panel { background: #fff; padding: 24px; margin-top: 20px; border: 1px solid #dfe7e1; border-radius: 12px; }
.panel-title { color: #25372c; font-size: 18px; font-weight: 500; margin-bottom: 16px; }
.entry-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.entry { display: flex; justify-content: space-between; padding: 16px; color: #42544a; background: #f4f7f4; border: 1px solid transparent; border-radius: 8px; cursor: pointer; transition: background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.entry:hover { color: #175c3b; background: #edf4ef; border-color: #c9dccd; }
.region-row { display: flex; justify-content: space-between; gap: 16px; padding: 12px 8px; border-bottom: 1px solid #edf1ee; color: #42544a; }
.region-type, .empty { color: #748078; font-size: 13px; }
@media (max-width: 768px) { .metric-grid, .entry-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
