// utils/addressSuggestion.js - 地址联想工具

/**
 * 地址联想工具
 * 支持搜索历史地址、热门地址、云端地址匹配
 */

const { cloudCall } = require('./request');

/**
 * 获取地址建议列表
 * @param {string} keyword 搜索关键词
 * @param {object} options 配置选项
 * @returns {Promise<Array>} 建议列表
 */
async function getAddressSuggestions(keyword, options = {}) {
  const { 
    limit = 10,           // 返回数量限制
    includeHistory = true,  // 包含历史地址
    includeHot = true,      // 包含热门地址
    includeNearby = true    // 包含附近地址
  } = options;

  try {
    // 并行获取多种建议
    const [historyResult, hotResult, nearbyResult] = await Promise.all([
      // 获取历史地址
      includeHistory ? getHistoryAddresses(keyword) : Promise.resolve([]),
      
      // 获取热门地址
      includeHot ? getHotAddresses(keyword) : Promise.resolve([]),
      
      // 获取附近地址
      includeNearby ? getNearbyAddresses() : Promise.resolve([])
    ]);

    // 合并结果
    let suggestions = [];
    
    // 关键词匹配的历史地址优先
    suggestions = suggestions.concat(
      historyResult.filter(a => 
        a.address.includes(keyword) || 
        a.name?.includes(keyword) ||
        a.pinyin?.includes(keyword.toLowerCase())
      ).map(a => ({ ...a, source: 'history' }))
    );

    // 关键词匹配的热门地址
    suggestions = suggestions.concat(
      hotResult.filter(a => 
        a.address.includes(keyword) || 
        a.name?.includes(keyword) ||
        a.pinyin?.includes(keyword.toLowerCase())
      ).map(a => ({ ...a, source: 'hot' }))
    );

    // 附近地址
    suggestions = suggestions.concat(
      nearbyResult.map(a => ({ ...a, source: 'nearby' }))
    );

    // 去重并限制数量
    suggestions = deduplicateSuggestions(suggestions).slice(0, limit);

    return suggestions;
  } catch (err) {
    console.error('获取地址建议失败:', err);
    return [];
  }
}

/**
 * 从本地存储获取历史地址
 * @param {string} keyword 搜索关键词
 * @returns {Array} 历史地址列表
 */
function getHistoryAddresses(keyword) {
  try {
    const history = wx.getStorageSync('address_history') || [];
    
    // 如果有关键词，进行过滤
    if (keyword && keyword.trim()) {
      const lowerKeyword = keyword.toLowerCase();
      return history.filter(addr => 
        addr.address?.includes(keyword) ||
        addr.name?.includes(keyword) ||
        addr.pinyin?.includes(lowerKeyword)
      );
    }
    
    // 返回最近使用的5个
    return history.slice(0, 5);
  } catch (err) {
    console.error('读取历史地址失败:', err);
    return [];
  }
}

/**
 * 获取热门地址
 * @param {string} keyword 搜索关键词
 * @returns {Array} 热门地址列表
 */
function getHotAddresses(keyword) {
  // 预设热门地址（可根据实际业务调整）
  const hotAddresses = [
    { address: '朝阳区建国门外大街1号', name: '国贸', pinyin: 'guomao', lat: 39.9085, lng: 116.4585 },
    { address: '海淀区中关村大街1号', name: '中关村', pinyin: 'zhongguancun', lat: 39.9859, lng: 116.3123 },
    { address: '东城区东长安街', name: '王府井', pinyin: 'wangfujing', lat: 39.9149, lng: 116.4123 },
    { address: '海淀区五道口', name: '五道口', pinyin: 'wudaokou', lat: 39.9896, lng: 116.3066 },
    { address: '朝阳区三里屯', name: '三里屯', pinyin: 'sanlitun', lat: 39.9355, lng: 116.4489 },
    { address: '海淀区上地信息路', name: '上地', pinyin: 'shangdi', lat: 40.0266, lng: 116.3123 },
    { address: '西城区西单北大街', name: '西单', pinyin: 'xidan', lat: 39.9127, lng: 116.3756 },
    { address: '朝阳区望京街', name: '望京', pinyin: 'wangjing', lat: 39.9965, lng: 116.4705 },
    { address: '丰台区西站', name: '北京西站', pinyin: 'beijingxizhan', lat: 39.8689, lng: 116.3214 },
    { address: '东城区北京站', name: '北京站', pinyin: 'beijingzhan', lat: 39.9046, lng: 116.4286 }
  ];

  if (!keyword || !keyword.trim()) {
    // 无关键词时返回前5个热门地址
    return hotAddresses.slice(0, 5);
  }

  const lowerKeyword = keyword.toLowerCase();
  return hotAddresses.filter(addr =>
    addr.address.includes(keyword) ||
    addr.name.includes(keyword) ||
    addr.pinyin.includes(lowerKeyword)
  );
}

/**
 * 获取附近常用地址
 * @returns {Promise<Array>} 附近地址列表
 */
async function getNearbyAddresses() {
  try {
    // 获取当前位置
    const location = await getCurrentPosition();
    if (!location) return [];

    // 尝试从云端获取
    const result = await cloudCall('location', {
      action: 'getNearbyAddresses',
      lat: location.lat,
      lng: location.lng
    }, { showLoading: false, showError: false });

    if (result && result.list) {
      return result.list;
    }
  } catch (err) {
    console.error('获取附近地址失败:', err);
  }
  
  return [];
}

/**
 * 获取当前位置
 * @returns {Promise<object|null>}
 */
function getCurrentPosition() {
  return new Promise((resolve) => {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => resolve({ lat: res.latitude, lng: res.longitude }),
      fail: () => resolve(null)
    });
  });
}

/**
 * 保存地址到历史记录
 * @param {object} address 地址信息
 */
function saveToHistory(address) {
  if (!address || !address.address) return;

  try {
    const history = wx.getStorageSync('address_history') || [];
    
    // 检查是否已存在
    const existingIndex = history.findIndex(h => 
      h.address === address.address && 
      h.lat === address.lat && 
      h.lng === address.lng
    );

    // 如果已存在，移到最前面
    if (existingIndex > -1) {
      const existing = history.splice(existingIndex, 1)[0];
      existing.useCount = (existing.useCount || 0) + 1;
      existing.lastUseTime = Date.now();
      history.unshift(existing);
    } else {
      // 添加新地址
      history.unshift({
        address: address.address,
        name: address.name || '',
        pinyin: address.pinyin || '',
        lat: address.lat,
        lng: address.lng,
        city: address.city || '',
        district: address.district || '',
        useCount: 1,
        lastUseTime: Date.now(),
        createTime: Date.now()
      });
    }

    // 限制历史记录数量
    const maxHistory = 20;
    if (history.length > maxHistory) {
      history.splice(maxHistory);
    }

    wx.setStorageSync('address_history', history);
  } catch (err) {
    console.error('保存历史地址失败:', err);
  }
}

/**
 * 清除历史地址记录
 */
function clearHistory() {
  try {
    wx.removeStorageSync('address_history');
  } catch (err) {
    console.error('清除历史地址失败:', err);
  }
}

/**
 * 获取搜索历史记录
 * @param {number} limit 返回数量
 * @returns {Array}
 */
function getRecentSearches(limit = 10) {
  try {
    const searches = wx.getStorageSync('address_search_history') || [];
    return searches.slice(0, limit);
  } catch (err) {
    return [];
  }
}

/**
 * 保存搜索关键词
 * @param {string} keyword 搜索关键词
 */
function saveSearchKeyword(keyword) {
  if (!keyword || !keyword.trim()) return;

  try {
    const searches = wx.getStorageSync('address_search_history') || [];
    
    // 移除重复
    const filtered = searches.filter(s => s !== keyword);
    
    // 添加到最前面
    filtered.unshift(keyword);
    
    // 限制数量
    if (filtered.length > 20) {
      filtered.splice(20);
    }

    wx.setStorageSync('address_search_history', filtered);
  } catch (err) {
    console.error('保存搜索历史失败:', err);
  }
}

/**
 * 去重建议列表
 * @param {Array} suggestions 建议列表
 * @returns {Array}
 */
function deduplicateSuggestions(suggestions) {
  const seen = new Set();
  return suggestions.filter(item => {
    const key = `${item.lat}-${item.lng}-${item.address}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * 按相关性排序
 * @param {Array} suggestions 建议列表
 * @param {string} keyword 搜索关键词
 * @returns {Array}
 */
function sortByRelevance(suggestions, keyword) {
  const lowerKeyword = keyword.toLowerCase();
  
  return suggestions.sort((a, b) => {
    // 历史地址优先
    if (a.source === 'history' && b.source !== 'history') return -1;
    if (b.source === 'history' && a.source !== 'history') return 1;
    
    // 按使用频率
    if (a.source === 'history' && b.source === 'history') {
      return (b.useCount || 0) - (a.useCount || 0);
    }
    
    // 热门地址优先
    if (a.source === 'hot' && b.source !== 'hot') return -1;
    if (b.source === 'hot' && a.source !== 'hot') return 1;
    
    // 名称匹配优先
    const aNameMatch = a.name?.toLowerCase().includes(lowerKeyword) ? 1 : 0;
    const bNameMatch = b.name?.toLowerCase().includes(lowerKeyword) ? 1 : 0;
    return bNameMatch - aNameMatch;
  });
}

module.exports = {
  getAddressSuggestions,
  getHistoryAddresses,
  getHotAddresses,
  getNearbyAddresses,
  saveToHistory,
  clearHistory,
  getRecentSearches,
  saveSearchKeyword,
  deduplicateSuggestions,
  sortByRelevance
};
