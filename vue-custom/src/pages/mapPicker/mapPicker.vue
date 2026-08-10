<template>
  <view class="map-picker-page">
    <!-- 沉浸式导航栏 -->
    <custom-navbar title="选择位置" show-back mode="transparent" text-color="dark" :placeholder="false"></custom-navbar>

    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-input-wrapper">
        <image class="search-icon" src="/static/icons/search.png" mode="aspectFit"></image>
        <input
          class="search-input"
          placeholder="搜索地址"
          placeholder-class="search-placeholder"
          :value="keywords"
          confirm-type="search"
          adjust-position
          @input="onSearchInput"
          @focus="onSearchFocus"
          @blur="onSearchBlur"
          @confirm="onSearch"
        />
        <image
          v-if="keywords"
          class="clear-icon"
          src="/static/icons/close.png"
          mode="aspectFit"
          @tap="onClearSearch"
        />
      </view>
      <view class="search-btn" @tap="onSearch">搜索</view>
    </view>

    <!-- 地址建议下拉列表 -->
    <view v-if="showSuggestions && suggestions.length > 0" class="suggestions-panel">
      <view
        v-for="(item, index) in suggestions"
        :key="index"
        class="suggestion-item"
        @tap="onSelectSuggestion(index)"
      >
        <view class="suggestion-icon">
          <image src="/static/icons/location.png" mode="aspectFit"></image>
        </view>
        <view class="suggestion-info">
          <text class="suggestion-name">{{ item.name || item.address }}</text>
          <text class="suggestion-address">{{ item.address }}</text>
        </view>
      </view>
    </view>

    <!-- 最近搜索（无关键词时显示） -->
    <view v-if="showSuggestions && !keywords && recentSearches.length > 0" class="suggestions-panel">
      <view class="suggestion-section">
        <view class="section-header">
          <text class="section-title">最近搜索</text>
        </view>
        <view
          v-for="(item, index) in recentSearches"
          :key="index"
          class="suggestion-item"
          @tap="onSelectHistorySearch(index)"
        >
          <view class="suggestion-icon">
            <image src="/static/icons/history.png" mode="aspectFit"></image>
          </view>
          <view class="suggestion-info">
            <text class="suggestion-name">{{ item }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 搜索结果 -->
    <view v-if="searchResults.length > 0" class="search-results">
      <view
        v-for="item in searchResults"
        :key="item.id"
        class="search-item"
        @tap="onSelectSearchResult(item)"
      >
        <view class="item-icon">
          <image src="/static/icons/location.png" mode="aspectFit"></image>
        </view>
        <view class="item-info">
          <text class="item-title">{{ item.title }}</text>
          <text class="item-address">{{ item.address }}</text>
        </view>
        <view class="item-arrow">
          <image src="/static/icons/arrow-right.png" mode="aspectFit"></image>
        </view>
      </view>
    </view>

    <!-- 地图 -->
    <map
      class="map-container"
      :style="{ height: mapHeight }"
      :latitude="latitude"
      :longitude="longitude"
      :scale="scale"
      :markers="markers"
      :polyline="polyline"
      show-location
      @tap="onMapTap"
      @regionchange="onMapMoveEnd"
    ></map>

    <!-- 定位按钮 -->
    <view class="locate-btn" @tap="onLocateCurrent">
      <image src="/static/icons/location.png" mode="aspectFit"></image>
    </view>

    <!-- 底部信息 -->
    <view class="bottom-bar">
      <!-- 当前位置信息 -->
      <view v-if="selectedLocation" class="location-info">
        <view class="info-pin">
          <image src="/static/icons/location-marker.png" mode="aspectFit"></image>
        </view>
        <view class="info-body">
          <text class="info-name">{{ selectedLocation.name || '当前位置' }}</text>
          <text class="info-address">{{ selectedLocation.address }}</text>
        </view>
      </view>

      <!-- 操作按钮 -->
      <view class="action-bar">
        <button class="btn-cancel" @tap="onCancel">取消</button>
        <button class="btn-confirm" @tap="onConfirm">确认选择</button>
      </view>
    </view>
  </view>
</template>

<script>
import map from '../../utils/map'
import toast from '../../utils/toast'

const DEFAULT_LAT = 39.908823
const DEFAULT_LNG = 116.397470
const RECENT_KEY = 'recentSearches'

export default {
  data() {
    return {
      keywords: '',
      searchResults: [],
      suggestions: [],
      showSuggestions: false,
      currentLocation: null,
      selectedLocation: null,
      mapHeight: '50vh',
      markers: [],
      polyline: [],
      scale: 16,
      latitude: DEFAULT_LAT,
      longitude: DEFAULT_LNG,
      selectingType: 'from',
      _centerLat: DEFAULT_LAT,
      _centerLng: DEFAULT_LNG,

      // 搜索相关
      recentSearches: [],
      inputFocused: false,
      isSearching: false,
      _searchTimer: null
    }
  },

  onLoad(options) {
    const { type, lat, lng, address } = options || {}

    this.selectingType = type || 'from'

    // 加载搜索历史
    this.loadSearchHistory()

    if (lat && lng) {
      const fromLat = parseFloat(lat)
      const fromLng = parseFloat(lng)
      this.latitude = fromLat
      this.longitude = fromLng
      this._centerLat = fromLat
      this._centerLng = fromLng
      this.selectedLocation = {
        lat: fromLat,
        lng: fromLng,
        address: address ? decodeURIComponent(address) : ''
      }
      this.addMarker(fromLat, fromLng)
    } else {
      this.getCurrentPosition()
    }
  },

  onUnload() {
    if (this._searchTimer) clearTimeout(this._searchTimer)
  },

  methods: {
    // 加载搜索历史
    loadSearchHistory() {
      try {
        const list = uni.getStorageSync(RECENT_KEY) || []
        this.recentSearches = Array.isArray(list) ? list.slice(0, 5) : []
      } catch (err) {
        this.recentSearches = []
      }
    },

    // 保存搜索关键词
    saveSearchKeyword(keyword) {
      if (!keyword || !keyword.trim()) return

      try {
        const list = uni.getStorageSync(RECENT_KEY) || []
        const filtered = (Array.isArray(list) ? list : []).filter((k) => k !== keyword)
        filtered.unshift(keyword)
        if (filtered.length > 20) filtered.splice(20)
        uni.setStorageSync(RECENT_KEY, filtered)
      } catch (err) {
        console.error('保存搜索历史失败:', err)
      }
    },

    // 定位到当前位置
    async getCurrentPosition() {
      try {
        toast.loading('定位中...')

        const location = await map.getCurrentLocationWithAddress()

        this.currentLocation = location
        this.latitude = location.lat
        this.longitude = location.lng
        this.scale = 16
        this.addMarker(location.lat, location.lng)

        toast.hideLoading()
      } catch (err) {
        toast.hideLoading()
        toast.error('定位失败，请检查定位权限')
        // 使用默认位置
        this.latitude = DEFAULT_LAT
        this.longitude = DEFAULT_LNG
      }
    },

    // 地图移动结束
    onMapMoveEnd(e) {
      // map 组件的 regionchange 事件中，detail 中包含 centerLocation
      const centerLocation = (e && e.detail && e.detail.centerLocation) || {}
      if (centerLocation.latitude && centerLocation.longitude) {
        this._centerLat = centerLocation.latitude
        this._centerLng = centerLocation.longitude
        this.reverseGeocodeLocation(centerLocation.latitude, centerLocation.longitude)
      }
    },

    // 点击地图
    onMapTap() {
      // 使用移动结束时记录的中心点坐标
      if (this._centerLat && this._centerLng) {
        this.reverseGeocodeLocation(this._centerLat, this._centerLng)
      }
    },

    // 逆地址解析
    async reverseGeocodeLocation(lat, lng) {
      try {
        const addressInfo = await map.reverseGeocode(lat, lng)
        const location = {
          lat,
          lng,
          address: addressInfo.address,
          name: (addressInfo.formatted_addresses && addressInfo.formatted_addresses.recommend) || addressInfo.address,
          province: addressInfo.province,
          city: addressInfo.city,
          district: addressInfo.district
        }

        this.selectedLocation = location
        this.addMarker(lat, lng)
      } catch (err) {
        console.error('逆地址解析失败:', err)
      }
    },

    // 添加标记
    addMarker(lat, lng) {
      this.markers = [{
        id: 1,
        latitude: lat,
        longitude: lng,
        width: 32,
        height: 32,
        iconPath: '/static/icons/location-marker.png',
        callout: {
          content: ' ',
          display: 'ALWAYS',
          padding: 10,
          borderRadius: 10
        }
      }]
    },

    // 搜索输入（防抖 300ms）
    onSearchInput(e) {
      const keywords = e.detail.value
      this.keywords = keywords

      if (this._searchTimer) clearTimeout(this._searchTimer)

      if (keywords.trim()) {
        this._searchTimer = setTimeout(() => {
          this.fetchSuggestions(keywords)
        }, 300)
      } else {
        this.suggestions = []
        this.showSuggestions = false
      }
    },

    // 获取地址建议
    async fetchSuggestions(keywords) {
      if (this.isSearching) return
      this.isSearching = true

      try {
        const results = await map.searchPlaces(keywords)
        const suggestions = results.map((item) => ({
          name: item.title,
          address: item.address,
          lat: item.lat,
          lng: item.lng,
          source: 'search'
        }))
        this.suggestions = suggestions
        this.showSuggestions = suggestions.length > 0
      } catch (err) {
        console.error('获取建议失败:', err)
        this.suggestions = []
        this.showSuggestions = false
      } finally {
        this.isSearching = false
      }
    },

    // 搜索框获得焦点
    onSearchFocus() {
      this.inputFocused = true
      this.showSuggestions = !!this.keywords || this.recentSearches.length > 0
    },

    // 搜索框失去焦点
    onSearchBlur() {
      // 延迟隐藏，优先处理点击事件
      setTimeout(() => {
        this.inputFocused = false
      }, 200)
    },

    // 搜索
    async onSearch() {
      const keywords = this.keywords.trim()
      if (!keywords) return

      this.showSuggestions = false

      try {
        toast.loading('搜索中...')

        const results = await map.searchPlaces(keywords)
        this.searchResults = results

        // 保存搜索历史
        this.saveSearchKeyword(keywords)
        this.loadSearchHistory()

        toast.hideLoading()
      } catch (err) {
        toast.hideLoading()
        toast.error('搜索失败')
      }
    },

    // 选中建议项
    onSelectSuggestion(index) {
      const suggestion = this.suggestions[index]
      if (!suggestion) return

      this.latitude = suggestion.lat
      this.longitude = suggestion.lng
      this._centerLat = suggestion.lat
      this._centerLng = suggestion.lng
      this.scale = 16
      this.keywords = suggestion.name || suggestion.address
      this.showSuggestions = false
      this.selectedLocation = {
        lat: suggestion.lat,
        lng: suggestion.lng,
        address: suggestion.address,
        name: suggestion.name || ''
      }

      this.addMarker(suggestion.lat, suggestion.lng)

      // 直接更新上一页，避免 setData 异步时序问题
      this.notifyPrevPage({
        lat: suggestion.lat,
        lng: suggestion.lng,
        address: suggestion.address,
        name: suggestion.name || '',
        type: this.selectingType
      })
    },

    // 清空搜索
    onClearSearch() {
      this.keywords = ''
      this.suggestions = []
      this.showSuggestions = false
    },

    // 选择历史搜索关键词
    onSelectHistorySearch(index) {
      const keyword = this.recentSearches[index]
      if (!keyword) return
      this.keywords = keyword
      this.onSearch()
    },

    // 选中搜索结果
    onSelectSearchResult(result) {
      if (!result) return

      this.latitude = result.lat
      this.longitude = result.lng
      this._centerLat = result.lat
      this._centerLng = result.lng
      this.scale = 16
      this.searchResults = []
      this.selectedLocation = {
        lat: result.lat,
        lng: result.lng,
        address: result.address,
        name: result.title
      }

      this.addMarker(result.lat, result.lng)

      // 直接更新上一页，避免 setData 异步时序问题
      this.notifyPrevPage({
        lat: result.lat,
        lng: result.lng,
        address: result.address,
        name: result.title,
        type: this.selectingType
      })
    },

    // 定位到当前位置
    onLocateCurrent() {
      this.getCurrentPosition()
    },

    // 确认选择
    onConfirm() {
      const { selectedLocation, selectingType } = this

      if (!selectedLocation) {
        toast.error('请先选择位置')
        return
      }

      // 返回上一页并传递数据
      this.notifyPrevPage({
        lat: selectedLocation.lat,
        lng: selectedLocation.lng,
        address: selectedLocation.address,
        name: selectedLocation.name || '',
        type: selectingType
      })

      uni.navigateBack()
    },

    // 取消选择
    onCancel() {
      uni.navigateBack()
    },

    // 回传选点结果给上一页
    notifyPrevPage(locationData) {
      const pages = getCurrentPages()
      const prevPage = pages[pages.length - 2]
      if (prevPage && typeof prevPage.selectLocation === 'function') {
        prevPage.selectLocation(locationData)
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.map-picker-page {
  min-height: 100vh;
  background: var(--md-surface);
  display: flex;
  flex-direction: column;
}

/* ========== 搜索栏（浮于地图上） ========== */
.search-bar {
  position: fixed;
  top: calc(88rpx + env(safe-area-inset-top, 0px));
  left: 24rpx;
  right: 24rpx;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 8rpx;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-full);
  box-shadow: var(--shadow-3);
}

.search-input-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  height: 76rpx;
  padding: 0 28rpx;
  background: var(--md-surface-container-high);
  border-radius: var(--radius-full);
  min-width: 0;
}

.search-icon {
  width: 32rpx;
  height: 32rpx;
  margin-right: 14rpx;
  opacity: 0.5;
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  height: 76rpx;
  font-size: 28rpx;
  color: var(--md-on-surface);
  min-width: 0;
}

.search-placeholder {
  color: var(--md-on-surface-variant);
  opacity: 0.6;
}

.clear-icon {
  width: 32rpx;
  height: 32rpx;
  opacity: 0.5;
  flex-shrink: 0;
}

.search-btn {
  height: 76rpx;
  padding: 0 32rpx;
  background: var(--md-primary);
  color: var(--md-on-primary);
  font-size: 27rpx;
  font-weight: 600;
  border-radius: var(--radius-full);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all var(--duration-1) var(--ease-standard);
}

.search-btn:active {
  filter: brightness(0.88);
  transform: scale(0.96);
}

/* ========== 建议下拉 ========== */
.suggestions-panel {
  position: fixed;
  top: calc(180rpx + env(safe-area-inset-top, 0px));
  left: 24rpx;
  right: 24rpx;
  z-index: 99;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-3);
  overflow: hidden;
  max-height: 50vh;
  overflow-y: auto;
}

.suggestion-section {
  padding: 8rpx 0;
}

.section-header {
  padding: 24rpx 28rpx 8rpx;
}

.section-title {
  font-size: 24rpx;
  font-weight: 700;
  color: var(--md-on-surface-variant);
  letter-spacing: 0.06em;
}

.suggestion-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 28rpx;
  transition: background var(--duration-1) var(--ease-standard);
}

.suggestion-item:active {
  background: var(--md-surface-container);
}

.suggestion-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: var(--radius-sm);
  background: var(--md-surface-container-high);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.suggestion-icon image {
  width: 34rpx;
  height: 34rpx;
  opacity: 0.6;
}

.suggestion-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.suggestion-name {
  font-size: 28rpx;
  font-weight: 500;
  color: var(--md-on-surface);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.suggestion-address {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ========== 搜索结果 ========== */
.search-results {
  position: fixed;
  top: calc(180rpx + env(safe-area-inset-top, 0px));
  left: 24rpx;
  right: 24rpx;
  z-index: 99;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-3);
  overflow: hidden;
  max-height: 55vh;
  overflow-y: auto;
}

.search-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 28rpx;
  border-bottom: 1rpx solid var(--md-outline-variant);
  transition: background var(--duration-1) var(--ease-standard);
}

.search-item:last-child {
  border-bottom: none;
}

.search-item:active {
  background: var(--md-primary-container);
}

.item-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: var(--radius-sm);
  background: var(--md-primary-container);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.item-icon image {
  width: 34rpx;
  height: 34rpx;
}

.item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.item-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--md-on-surface);
}

.item-address {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-arrow {
  width: 32rpx;
  height: 32rpx;
  opacity: 0.35;
}

.item-arrow image {
  width: 100%;
  height: 100%;
}

/* ========== 地图 ========== */
.map-container {
  flex: 1;
  width: 100%;
}

/* ========== 定位按钮 ========== */
.locate-btn {
  position: fixed;
  right: 28rpx;
  bottom: calc(340rpx + env(safe-area-inset-bottom, 0px));
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: var(--md-surface-container-lowest);
  box-shadow: var(--shadow-3);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 30;
}

.locate-btn image {
  width: 44rpx;
  height: 44rpx;
}

/* ========== 底部信息 ========== */
.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-xl) var(--radius-xl) 0 0;
  padding: 28rpx 28rpx calc(24rpx + env(safe-area-inset-bottom, 0px));
  box-shadow: 0 -8rpx 32rpx rgba(25, 27, 32, 0.12);
}

.location-info {
  display: flex;
  align-items: flex-start;
  gap: 20rpx;
  margin-bottom: 24rpx;
}

.info-pin {
  width: 72rpx;
  height: 72rpx;
  border-radius: var(--radius-sm);
  background: var(--md-primary-container);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.info-pin image {
  width: 40rpx;
  height: 40rpx;
}

.info-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding-top: 4rpx;
}

.info-name {
  font-size: 29rpx;
  font-weight: 700;
  color: var(--md-on-surface);
}

.info-address {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  line-height: 1.5;
}

.action-bar {
  display: flex;
  gap: 20rpx;
}

.btn-cancel {
  flex: 1;
  height: 92rpx;
  border-radius: var(--radius-full);
  background: var(--md-surface-container-low);
  color: var(--md-on-surface-variant);
  font-size: 29rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-cancel::after {
  border: none;
}

.btn-cancel:active {
  background: var(--md-surface-container-high);
}

.btn-confirm {
  flex: 1.5;
  height: 92rpx;
  border-radius: var(--radius-full);
  background: linear-gradient(135deg, #1A5ECB 0%, #2563EB 100%);
  color: var(--md-on-primary);
  font-size: 29rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-brand);
}

.btn-confirm::after {
  border: none;
}

.btn-confirm:active {
  transform: scale(0.97);
  filter: brightness(0.9);
}
</style>
