// pages/mapPicker/mapPicker.js
const map = require('../../utils/map');
const toast = require('../../utils/toast');
const {
  getAddressSuggestions,
  saveToHistory,
  saveSearchKeyword,
  getRecentSearches
} = require('../../utils/addressSuggestion');

Page({
  data: {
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
    latitude: 39.908823,
    longitude: 116.397470,
    selectingType: 'from',
    _centerLat: 39.908823,
    _centerLng: 116.397470,
    
    // 搜索相关
    recentSearches: [],
    hotAddresses: [],
    inputFocused: false,
    isSearching: false
  },

  onLoad(options) {
    const { type, lat, lng, address } = options || {};

    this.setData({ selectingType: type });

    // 加载搜索历史
    this.loadSearchHistory();

    if (lat && lng) {
      this.setData({
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
        selectedLocation: {
          lat: parseFloat(lat),
          lng: parseFloat(lng),
          address: decodeURIComponent(address || '')
        }
      });
      this.addMarker(parseFloat(lat), parseFloat(lng));
    } else {
      this.getCurrentPosition();
    }
  },

  onShow() {
    // 显示地图
  },

  // 加载搜索历史
  loadSearchHistory() {
    const recentSearches = getRecentSearches(5);
    this.setData({ recentSearches });
  },
  async getCurrentPosition() {
    try {
      wx.showLoading({ title: '定位中...' });
      
      const location = await map.getCurrentLocationWithAddress();
      
      this.setData({
        currentLocation: location,
        latitude: location.lat,
        longitude: location.lng,
        scale: 16
      });
      
      this.addMarker(location.lat, location.lng);
      
      wx.hideLoading();
    } catch (err) {
      wx.hideLoading();
      wx.showToast({
        title: '定位失败，请检查定位权限',
        icon: 'none'
      });
      // 使用默认位置
      this.setData({
        latitude: 39.908823,
        longitude: 116.397470
      });
    }
  },

  // 地图移动结束
  onMapMoveEnd(e) {
    // map 组件的 regionchange 事件中，detail 中包含 mapPosition 和 centerLocation
    const { centerLocation } = e.detail || {};
    if (centerLocation) {
      this.setData({
        _centerLat: centerLocation.latitude,
        _centerLng: centerLocation.longitude
      });
      this.reverseGeocodeLocation(centerLocation.latitude, centerLocation.longitude);
    }
  },

  // 点击地图
  onMapTap(e) {
    // 使用移动结束时记录的中心点坐标
    const { _centerLat, _centerLng } = this.data;
    if (_centerLat && _centerLng) {
      this.reverseGeocodeLocation(_centerLat, _centerLng);
    }
  },

  // 逆地址解析
  async reverseGeocodeLocation(lat, lng) {
    try {
      const addressInfo = await map.reverseGeocode(lat, lng);
      const location = {
        lat,
        lng,
        address: addressInfo.address,
        name: addressInfo.formatted_addresses?.recommend || addressInfo.address,
        province: addressInfo.province,
        city: addressInfo.city,
        district: addressInfo.district
      };
      
      this.setData({ selectedLocation: location });
      this.addMarker(lat, lng);
    } catch (err) {
      console.error('逆地址解析失败:', err);
    }
  },

  // 添加标记
  addMarker(lat, lng) {
    this.setData({
      markers: [{
        id: 1,
        latitude: lat,
        longitude: lng,
        width: 32,
        height: 32,
        iconPath: '/assets/icons/location-marker.png',
        callout: {
          content: ' ',
          display: 'ALWAYS',
          padding: 10,
          borderRadius: 10
        }
      }]
    });
  },

  // 搜索输入
  onSearchInput(e) {
    const keywords = e.detail.value;
    this.setData({ keywords });
    
    // 防抖处理
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    
    if (keywords.trim()) {
      this.searchTimer = setTimeout(() => {
        this.fetchSuggestions(keywords);
      }, 300);
    } else {
      this.setData({ 
        suggestions: [],
        showSuggestions: false 
      });
    }
  },

  // 获取地址建议
  async fetchSuggestions(keywords) {
    if (this.data.isSearching) return;
    
    this.setData({ isSearching: true });
    
    try {
      const suggestions = await getAddressSuggestions(keywords);
      this.setData({ 
        suggestions,
        showSuggestions: suggestions.length > 0,
        isSearching: false
      });
    } catch (err) {
      console.error('获取建议失败:', err);
      this.setData({ isSearching: false });
    }
  },

  // 搜索框获得焦点
  onSearchFocus() {
    this.setData({ 
      inputFocused: true,
      showSuggestions: this.data.keywords ? true : (this.data.recentSearches.length > 0 || this.data.hotAddresses.length > 0)
    });
  },

  // 搜索框失去焦点
  onSearchBlur() {
    // 延迟隐藏，优先处理点击事件
    setTimeout(() => {
      this.setData({ inputFocused: false });
    }, 200);
  },

  // 搜索
  async onSearch() {
    const { keywords } = this.data;
    if (!keywords.trim()) return;

    this.setData({ showSuggestions: false });

    try {
      wx.showLoading({ title: '搜索中...' });
      
      const results = await map.searchPlaces(keywords);
      
      this.setData({ searchResults: results });
      
      // 保存搜索历史
      saveSearchKeyword(keywords);
      this.loadSearchHistory();
      
      wx.hideLoading();
    } catch (err) {
      wx.hideLoading();
      toast.error('搜索失败');
    }
  },

  // 选中建议项
  onSelectSuggestion(e) {
    const suggestion = e.currentTarget.dataset.suggestion;
    const { selectingType } = this.data;

    this.setData({
      latitude: suggestion.lat,
      longitude: suggestion.lng,
      scale: 16,
      keywords: suggestion.name || suggestion.address,
      showSuggestions: false,
      selectedLocation: {
        lat: suggestion.lat,
        lng: suggestion.lng,
        address: suggestion.address,
        name: suggestion.name || ''
      }
    });

    this.addMarker(suggestion.lat, suggestion.lng);

    // 保存到历史记录
    saveToHistory(suggestion);

    // 直接更新上一页，避免 setData 异步时序问题
    // type 从回调参数直接传入，不依赖 mapPicker 的 setData
    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];
    const type = selectingType; // 同步获取，当前函数作用域已有
    if (prevPage && typeof prevPage.selectLocation === 'function') {
      prevPage.selectLocation({
        lat: suggestion.lat,
        lng: suggestion.lng,
        address: suggestion.address,
        name: suggestion.name || '',
        type: type  // 直接传 type，不走 this.data
      });
    }
  },

  // 清空搜索
  onClearSearch() {
    this.setData({
      keywords: '',
      suggestions: [],
      showSuggestions: false
    });
  },

  // 选择历史搜索关键词
  onSelectHistorySearch(e) {
    const keyword = e.currentTarget.dataset.keyword;
    this.setData({ keywords: keyword });
    this.onSearch();
  },

  // 选中搜索结果
  onSelectSearchResult(e) {
    const result = e.currentTarget.dataset.result;
    const { selectingType } = this.data;

    this.setData({
      latitude: result.lat,
      longitude: result.lng,
      scale: 16,
      searchResults: [],
      selectedLocation: {
        lat: result.lat,
        lng: result.lng,
        address: result.address,
        name: result.title
      }
    });

    this.addMarker(result.lat, result.lng);

    // 直接更新上一页，避免 setData 异步时序问题
    // type 从回调参数直接传入，不依赖 mapPicker 的 setData
    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];
    const type = selectingType; // 同步获取
    if (prevPage && typeof prevPage.selectLocation === 'function') {
      prevPage.selectLocation({
        lat: result.lat,
        lng: result.lng,
        address: result.address,
        name: result.title,
        type: type
      });
    }
  },

  // 定位到当前位置
  onLocateCurrent() {
    this.getCurrentPosition();
  },

  // 确认选择
  onConfirm() {
    const { selectedLocation, selectingType } = this.data;

    if (!selectedLocation) {
      toast.error('请先选择位置');
      return;
    }

    // 保存到历史记录
    saveToHistory(selectedLocation);

    // 返回上一页并传递数据
    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];

    if (prevPage) {
      // 直接传入选址类型，不依赖 setData 异步
      const locationData = {
        lat: selectedLocation.lat,
        lng: selectedLocation.lng,
        address: selectedLocation.address,
        name: selectedLocation.name || '',
        type: selectingType  // 直接传 type，不走 this.data
      };

      // 调用上一页的回调方法
      if (typeof prevPage.selectLocation === 'function') {
        prevPage.selectLocation(locationData);
      }
    }

    wx.navigateBack();
  },

  // 取消选择
  onCancel() {
    wx.navigateBack();
  }
});
