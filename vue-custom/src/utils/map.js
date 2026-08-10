/**
 * 地图工具（uni-app 版）
 * 与原生版 custom/miniprogram/utils/map.js 功能对齐：
 * 定位 + 逆地址解析 + POI 搜索 + 路线规划（腾讯地图 WebService）
 */
const MAP_KEY = '65OBZ-F5SCQ-SRI5G-2BTUO-C2HK2-NUBYO'

/**
 * 通用 request（uni.request 封装）
 */
function uniRequest(url, data = {}) {
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      data: { ...data, key: MAP_KEY },
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.status === 0) {
          resolve(res.data)
        } else {
          reject(new Error((res.data && res.data.message) || '地图服务请求失败'))
        }
      },
      fail: (err) => reject(err)
    })
  })
}

/**
 * 获取当前定位
 * @returns {Promise<{lat, lng, accuracy}>}
 */
export function getCurrentLocation() {
  return new Promise((resolve) => {
    uni.getLocation({
      type: 'gcj02',
      success: (res) => {
        resolve({ lat: res.latitude, lng: res.longitude, accuracy: res.accuracy })
      },
      fail: () => {
        // 无权限时使用默认坐标（北京）
        resolve({ lat: 39.908823, lng: 116.397470, accuracy: 0 })
      }
    })
  })
}

/**
 * 定位 + 逆地址解析
 */
export async function getCurrentLocationWithAddress() {
  const location = await getCurrentLocation()
  const addressInfo = await reverseGeocode(location.lat, location.lng)
  return { ...location, ...addressInfo }
}

/**
 * 坐标 → 地址
 */
export function reverseGeocode(lat, lng) {
  return uniRequest('https://apis.map.qq.com/ws/geocoder/v1/', {
    location: `${lat},${lng}`,
    get_poi: 1
  }).then((data) => {
    const result = data.result
    return {
      address: result.address,
      formatted_addresses: result.formatted_addresses,
      province: result.ad_info.province,
      city: result.ad_info.city,
      district: result.ad_info.district
    }
  })
}

/**
 * POI 关键字搜索
 */
export function searchPlaces(keyword, location = '') {
  const data = {
    keyword,
    page_size: 20,
    page_index: 1
  }
  if (location) data.location = location
  return uniRequest('https://apis.map.qq.com/ws/place/v1/search', data).then((res) => {
    return (res.data || []).map((item) => ({
      id: item.id,
      title: item.title,
      address: item.address,
      lat: item.location.lat,
      lng: item.location.lng,
      category: item.category
    }))
  })
}

/**
 * 驾车路线规划
 * @returns {Promise<{distance, duration, polyline}>}
 */
export function calculateRoute(from, to) {
  return uniRequest('https://apis.map.qq.com/ws/direction/v1/driving/', {
    from: `${from.lat},${from.lng}`,
    to: `${to.lat},${to.lng}`
  }).then((data) => {
    const route = data.result.routes[0]
    const polyline = route.polyline
    // 坐标点压缩：每两位组成一个坐标
    const coords = []
    for (let i = 2; i < polyline.length; i += 2) {
      coords.push({
        lat: polyline[i - 1] / 1000000,
        lng: polyline[i] / 1000000
      })
    }
    return {
      distance: route.distance,
      duration: route.duration,
      polyline: coords
    }
  })
}

/**
 * 球面距离计算（兜底，公里）
 */
export function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export const MAP_CONFIG = { MAP_KEY }

export default {
  getCurrentLocation,
  getCurrentLocationWithAddress,
  reverseGeocode,
  searchPlaces,
  calculateRoute,
  calculateDistance
}
