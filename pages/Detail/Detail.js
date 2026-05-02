Page({
  data: {
    di:'',
    description: '',
    location: '',
    reporter: '',
    reportTime: '',
    images: [] // 图片URL数组
  },

  onLoad(options) {
    const decodeParam = (param) => {
      if (typeof param !== 'string') return param;
      try {
        return decodeURIComponent(param);
      } catch (e) {
        console.warn('解码参数失败：', param, e);
        return param;
      }
    };
    const id = decodeParam(options.id) || '';
    const description = decodeParam(options.description) || '';
    const location = decodeParam(options.location) || '';
    const reporter = decodeParam(options.reporter) || '';
    const reportTime = decodeParam(options.reportTime) || '';
  
    const imagesJson = decodeParam(options.images) || '[]';
    let images = [];
    try {
      images = JSON.parse(imagesJson);
    } catch (e) {
      console.error('解析 images JSON 失败：', e, '内容：', imagesJson);
      images = [];
    }
  
    this.setData({
      id,
      description,
      location,
      reporter,
      reportTime,
      images,
    });
  },

  // 🖼️ 点击图片预览（支持多图，但这里默认展示原图，你可以传入数组）
  previewImage(e) {
    const current = e.currentTarget.dataset.current;
    const src = e.currentTarget.dataset.src;

    // 如果未来是多张图，可以传入整个 images 数组，这里简单处理点击放大当前图
    wx.previewImage({
      current: current, // 当前显示图片的链接
      urls: [src]       // 展示的图片列表，这里只有一张
    });
  },

  // 🏠 返回上一页
  goBack() {
    wx.switchTab({
      url: '/pages/home/home',
    });
  },

  // ✅ 整改按钮（占位，可后续接入接口）
  handleRectify() {
    wx.navigateTo({
      url: '/pages/publish2/publish2?id='+this.data.id+'&text='+this.data.description+'&location='+this.data.location,
    })
    // TODO: 跳转到整改页面 或 调用整改接口
  },
  onShareAppMessage() {
    return {
      title: this.data.location,
      path: '/pages/Detail/Detail?id='+this.data.id+'&description='+this.data.description+'&location='+this.data.location+'&reporter='+this.data.reporter+'&reportTime='+this.data.reportTime+'&images='+JSON.stringify(this.data.images)
    }
  },
});