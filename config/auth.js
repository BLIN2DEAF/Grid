// utils/auth.js
const app = getApp();
const api = require("../config/api.js");

/**
 * 页面登录检查装饰器
 * @param {Object} pageObj 页面对象
 */
export function requireLogin(pageObj) {
  const { onLoad, onShow } = pageObj;
  
  // 重写 onLoad
  pageObj.onLoad = function(options) {
    // 先检查登录状态
    this.checkLoginStatus(() => {
      // 登录成功后再执行原来的onLoad
      if (onLoad) {
        onLoad.call(this, options);
      }
    });
  };
  
  // 重写 onShow
  pageObj.onShow = function() {
    // 每次显示页面都检查登录状态
    this.checkLoginStatus(() => {
      if (onShow) {
        onShow.call(this);
      }
    });
  };
  
  // 添加登录检查方法
  pageObj.checkLoginStatus = function(callback) {
    const token = wx.getStorageSync('token');
    const phoneNumber = wx.getStorageSync('phoneNumber');
    
    if (!token || !phoneNumber) {
      console.log('未登录，跳转到登录页');
      this.redirectToLogin();
      return;
    }
    
    // 如果全局已有用户信息，直接继续
    if (app.globalData.userInfo) {
      callback && callback();
      return;
    }
    
    // 验证token
    wx.request({
      url: api.VertifyTokenAPI,
      method: 'POST',
      data: { phoneNumber, token },
      success: (res) => {
        if (res.data && res.data.success) {
          let userInfo = res.data.user;
          if (typeof userInfo === 'string') {
            try {
              userInfo = JSON.parse(userInfo);
            } catch (e) {
              console.error('userInfo JSON解析失败', e);
              userInfo = null;
            }
          }
          
          app.globalData.userInfo = userInfo;
          callback && callback();
        } else {
          console.log('Token验证失败，跳转登录');
          this.redirectToLogin();
        }
      },
      fail: (err) => {
        console.error('Token验证请求失败', err);
        // 网络错误时，如果有缓存的用户信息，允许继续
        if (app.globalData.userInfo) {
          callback && callback();
        } else {
          this.redirectToLogin();
        }
      }
    });
  };
  
  // 跳转到登录页
  pageObj.redirectToLogin = function() {
    wx.removeStorageSync('token');
    wx.removeStorageSync('phoneNumber');
    app.globalData.userInfo = null;
    
    wx.redirectTo({
      url: '/pages/login/login',
      fail: () => {
        wx.reLaunch({
          url: '/pages/login/login'
        });
      }
    });
  };
  
  return pageObj;
}