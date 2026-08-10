/**
 * 地图工具模块
 * 封装腾讯地图 SDK 相关功能
 */

const MAP_KEY = '65OBZ-F5SCQ-SRI5G-2BTUO-C2HK2-NUBYO';
const MAP_SDK_VERSION = '2.0';

/**
 * 获取当前位置
 * @returns {Promise<{lat: number, lng: number, address: string}>}
 */
function getCurrentLocation() {
  return new Promise((resolve, reject) => {
wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        resolve({
          lat: res.latitude,
          lng: res.longitude,
          accuracy: res.accuracy
        });
      },
      fail: () => {
        // 开发者工具/无权限时，使用默认坐标
        resolve({
          lat: 39.908823,
          lng: 116.397470,
          accuracy: 0
        });
      }
    });
  });
}

/**
 * 获取当前位置及其地址描述
 */
async function getCurrentLocationWithAddress() {
  try {
    const location = await getCurrentLocation();
    const addressInfo = await reverseGeocode(location.lat, location.lng);
    return {
      ...location,
      ...addressInfo
    };
  } catch (err) {
    throw err;
  }
}

/**
 * 逆地址解析（坐标转地址）
 */
function reverseGeocode(lat, lng) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: 'https://apis.map.qq.com/ws/geocoder/v1/',
      data: {
        location: `${lat},${lng}`,
        key: MAP_KEY,
        get_poi: 1
      },
      success: (res) => {
        if (res.data.status === 0) {
          const result = res.data.result;
          resolve({
            address: result.address,
            formatted_addresses: result.formatted_addresses,
            province: result.ad_info.province,
            city: result.ad_info.city,
            district: result.ad_info.district
          });
        } else {
          reject(new Error(res.data.message || '逆地址解析失败'));
        }
      },
      fail: reject
    });
  });
}

/**
 * 地址解析（地址转坐标）
 */
function geocode(address) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: 'https://apis.map.qq.com/ws/geocoder/v1/',
      data: {
        address,
        key: MAP_KEY
      },
      success: (res) => {
        if (res.data.status === 0) {
          const result = res.data.result;
          resolve({
            lat: result.location.lat,
            lng: result.location.lng,
            address: result.title
          });
        } else {
          reject(new Error(res.data.message || '地址解析失败'));
        }
      },
      fail: reject
    });
  });
}

/**
 * 计算两点之间的距离（米）
 */
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // 地球半径（米）
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * 角度转弧度
 */
function toRad(deg) {
  return deg * Math.PI / 180;
}

/**
 * 路线规划
 */
function calculateRoute(origin, destination, mode = 'driving') {
  return new Promise((resolve, reject) => {
    wx.request({
      url: 'https://apis.map.qq.com/ws/direction/v1/',
      data: {
        from: `${origin.lat},${origin.lng}`,
        to: `${destination.lat},${destination.lng}`,
        key: MAP_KEY,
        mode
      },
      success: (res) => {
        if (res.data.status === 0 && res.data.result && res.data.result.routes && res.data.result.routes.length > 0) {
          const result = res.data.result;
          const route = result.routes[0];

          resolve({
            distance: route.distance,           // 总距离（米）
            duration: route.duration,          // 预计时间（秒）
            polyline: decodePolyline(route.polyline), // 路线坐标点
            steps: route.steps.map(step => ({
              instruction: step.instruction,
              distance: step.distance,
              duration: step.duration
            }))
          });
        } else {
          const fallbackDistance = calculateDistance(origin.lat, origin.lng, destination.lat, destination.lng);
          resolve({
            distance: fallbackDistance,
            duration: Math.round(fallbackDistance / 13.9),
            polyline: [],
            steps: []
          });
        }
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
}

/**
 * 解码路线坐标
 */
function decodePolyline(encoded) {
  const poly = [];
  let index = 0;
  const len = encoded.length;
  
  while (index < len) {
    let b, shift = 0, result = 0;
    
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    
    const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
    shift = 0;
    result = 0;
    
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    
    const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
    
    poly.push({
      lat: poly[poly.length - 1]?.lat + dlat / 100000.0,
      lng: poly[poly.length - 1]?.lng + dlng / 100000.0
    });
  }
  
  return poly;
}

/**
 * 估算价格
 */
function estimatePrice(distance, vehicleType) {
  const pricing = {
    'electric': { basePrice: 15, baseKm: 3, perKm: 2 },
    'small-van': { basePrice: 30, baseKm: 5, perKm: 3 },
    'medium-van': { basePrice: 56, baseKm: 5, perKm: 4 },
    'small-truck': { basePrice: 88, baseKm: 5, perKm: 5 },
    'medium-truck': { basePrice: 128, baseKm: 5, perKm: 6 },
    'flat-truck': { basePrice: 168, baseKm: 5, perKm: 7 },
    'large-truck': { basePrice: 268, baseKm: 5, perKm: 8 }
  };
  
  const config = pricing[vehicleType] || pricing['small-van'];
  const distanceKm = distance / 1000;
  
  if (distanceKm <= config.baseKm) {
    return config.basePrice;
  }
  
  return config.basePrice + Math.ceil(distanceKm - config.baseKm) * config.perKm;
}

/**
 * 估算时间
 */
function estimateTime(distance, mode = 'driving') {
  const speedMap = {
    driving: 30,  // km/h 城市道路平均速度
    walking: 5,   // km/h
    bicycling: 15 // km/h
  };
  
  const speed = speedMap[mode] || speedMap.driving;
  const distanceKm = distance / 1000;
  
  return Math.ceil(distanceKm / speed * 60); // 返回分钟数
}

/**
 * 打开地图选择位置
 */
function chooseLocation() {
  return new Promise((resolve, reject) => {
    wx.chooseLocation({
      type: 'gcj02',
      success: (res) => {
        resolve({
          lat: res.latitude,
          lng: res.longitude,
          address: res.address,
          name: res.name,
          formattedAddress: res.address
        });
      },
      fail: (err) => {
        if (err.errMsg === 'chooseLocation:fail cancel') {
          resolve(null); // 用户取消
        } else {
          reject(err);
        }
      }
    });
  });
}

/**
 * 打开地图查看位置
 */
function openLocation(lat, lng, name, address) {
  wx.openLocation({
    latitude: lat,
    longitude: lng,
    name: name || '',
    address: address || '',
    scale: 18
  });
}

/**
 * 搜索地点
 */
function searchPlaces(keyword, region) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: 'https://apis.map.qq.com/ws/place/v1/search',
      data: {
        keyword,
        boundary: region ? `region(${region},0)` : 'nearby(39.908823,116.397470,10000)',
        key: MAP_KEY,
        page_size: 20
      },
      success: (res) => {
        if (res.data.status === 0) {
          const places = res.data.data.map(item => ({
            id: item.id,
            title: item.title,
            address: item.address,
            category: item.category,
            lat: item.location.lat,
            lng: item.location.lng,
            distance: item._distance
          }));
          resolve(places);
        } else {
          reject(new Error(res.data.message || '搜索失败'));
        }
      },
      fail: reject
    });
  });
}

/**
 * 距离计算（批量）
 */
function calculateDistanceBatch(points) {
  const result = [];
  for (let i = 0; i < points.length - 1; i++) {
    const distance = calculateDistance(
      points[i].lat, points[i].lng,
      points[i + 1].lat, points[i + 1].lng
    );
    result.push({
      from: points[i],
      to: points[i + 1],
      distance
    });
  }
  return result;
}

module.exports = {
  // 基础
  getCurrentLocation,
  getCurrentLocationWithAddress,
  reverseGeocode,
  geocode,
  
  // 距离与路线
  calculateDistance,
  calculateRoute,
  calculateDistanceBatch,
  decodePolyline,
  
  // 价格与时间
  estimatePrice,
  estimateTime,
  
  // 地图交互
  chooseLocation,
  openLocation,
  searchPlaces,
  
  // 配置
  MAP_KEY,
  MAP_SDK_VERSION
};
