const api = require("../../config/api")
const app = getApp();
// pages/check/check.js
Page({
  data: {
    id:'',
    description: '',
    location: '',
    DamageImages: [],
    reporter: '',
    DamageReportTime: '',
    disposer: '',
    DisposeImages: [],
    DisposeTime: '',
    DisposeMethod: ''
  },

  onLoad(options) {
    var that = this;
    const id = options.id
    this.setData({id:id})
    wx.request({
      url: api.RetrieveInfo + id,
      method: "GET",
      success(res) {
        that.setData({
          description: res.data.description,
          location: res.data.location,
          DamageImages: res.data.DamageImages,
          reporter: res.data.reporter,
          DamageReportTime: res.data.DamageReportTime,
          disposer: res.data.disposer,
          DisposeImages: res.data.DisposeImages,
          DisposeTime: res.data.DisposeTime,
          DisposeMethod: res.data.DisposeMethod
        })
        console.log(that.data.DisposeImages)
      }
    })
  },

  previewImage(e) {
    const current = e.currentTarget.dataset.current;
    const src = e.currentTarget.dataset.src;
    wx.previewImage({
      current: current,
      urls: [src]
    });
  },
  goBack() {
    wx.switchTab({
      url: '/pages/home/home',
    });
  },
  handleRefuse() {
    const userInfo = JSON.parse(app.globalData.userInfo);
    var that=this;
    if (userInfo.status != "段长") {
      // 非段长，无权限
      wx.showToast({
        title: '您暂未授权此操作，请联系段长进行验收',
        icon: 'none',
        duration: 2000
      });
    } 
    else {
      // 是段长，弹出确认框：是否确认不通过？
      wx.showModal({
        title: '确认操作',
        content: '您确定要将此记录标记为“不通过”吗？',
        confirmText: '确定',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            // 用户点击了【确定】
            wx.request({
              url: api.SaveDisposeInfo + that.data.id,  // 请确保 id 是定义好的变量
              method: 'PUT',
              header: {
                'Content-Type': 'application/json'
              },
              data: {
                status: 1 // 假设 1 代表“不通过”
              },
              success: (res) => {
                setTimeout(() => {
                  wx.showToast({
                    title: '请联系整改人员进一步整改！',
                    icon:"none"
                  })
                }, 1000);
                wx.switchTab({
                  url: '/pages/home/home',
                });
              },
              fail: (err) => {
                console.error('提交失败:', err);
                this.showToast('提交失败，请重试', 'none');
              }
            });
          } else {
            // 用户点击了【取消】，啥也不做
            console.log('用户取消了不通过操作');
            // 可以加个提示：wx.showToast({...}) 如不需要可省略
          }
        }
      });
    }
  },
  handleRectify(){
    var that=this;
    console.log(app.globalData.userInfo.status)
    if(JSON.parse(app.globalData.userInfo).status!="段长"){
      wx.showToast({
        title: '您暂未授权此操作，请联系段长进行验收',
        icon:'none',
        duration:1000
      })
    }    else {
      // 是段长，弹出确认框：是否确认不通过？
      wx.showModal({
        title: '确认操作',
        content: '您确定要将此记录验收通过吗？',
        confirmText: '确定',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            // 用户点击了【确定】
            wx.request({
              url: api.checkinfo + that.data.id,  // 请确保 id 是定义好的变量
              method: 'PUT',
              header: {
                'Content-Type': 'application/json'
              },
              data: {
                checker_id:JSON.parse(app.globalData.userInfo).id
              },
              success: (res) => {
                setTimeout(() => {
                  wx.showToast({
                    title: '已成功销号！',
                    icon:"success"
                  })
                }, 2000);
                wx.switchTab({
                  url: '/pages/home/home',
                });
              },
              fail: (err) => {
                console.error('提交失败:', err);
                this.showToast('提交失败，请重试', 'none');
              }
            });
          } else {
            // 用户点击了【取消】，啥也不做
            console.log('用户取消了不通过操作');
            // 可以加个提示：wx.showToast({...}) 如不需要可省略
          }
        }
      });
    }
  },
  onReady() {},
  onShow() {},
  onHide() {},
  onUnload() {},
  onPullDownRefresh() {},
  onReachBottom() {},
  onShareAppMessage() {
    return {
      title: this.data.location,
      url:""
    }
  },
})