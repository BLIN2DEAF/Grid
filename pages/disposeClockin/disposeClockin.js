const api = require("../../config/api");

Page({
  data: {
    spotId: null,
    recordId: null,
    record: null,

    // [{ url, progress, fileKey, isUploading }]
    disposeImages: [],
    disposeMethod: ""
  },

  onLoad(options) {
    if (!options.id) {
      wx.showToast({ title: '缺少打卡点ID', icon: 'none' });
      return;
    }

    this.setData({ spotId: Number(options.id) });
    this.loadLatestAbnormal();
  },

  loadLatestAbnormal() {
    wx.request({
      url: api.DisposeClockinRecord,
      method: "GET",
      data: { spot_id: this.data.spotId },
      success: res => {
        if (!res.data?.data) {
          wx.showToast({ title: "暂无待整改记录", icon: "none" });
          return;
        }

        this.setData({
          record: res.data.data,
          recordId: res.data.data.id
        });
      }
    });
  },

  /* ================= 选择图片 ================= */
  chooseDisposeImage() {
    const remain = 4 - this.data.disposeImages.length;
    if (remain <= 0) {
      wx.showToast({ title: "最多上传4张", icon: "none" });
      return;
    }

    wx.chooseImage({
      count: remain,
      sizeType: ['compressed'],
      success: res => {
        const newImgs = res.tempFilePaths.map(path => ({
          url: path,
          progress: 0,
          fileKey: null,
          isUploading: true
        }));

        const start = this.data.disposeImages.length;
        this.setData({
          disposeImages: this.data.disposeImages.concat(newImgs)
        });

        res.tempFilePaths.forEach((path, idx) => {
          this.uploadToCOS(path, start + idx);
        });
      }
    });
  },

  /* ================= COS 上传 ================= */
  uploadToCOS(filePath, index) {
    const ext = filePath.split('.').pop() || 'jpg';
    const fileName = `dispose/${this.data.recordId}/${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    wx.request({
      url: api.GetuploadPicUrl,
      method: "POST",
      data: { fileName },
      success: res => {
        if (!res.data?.success) {
          this.markUploadFail(index);
          return;
        }

        const { uploadUrl, fileKey, publicUrl } = res.data;
        const fileData = wx.getFileSystemManager().readFileSync(filePath);

        wx.request({
          url: uploadUrl,
          method: "PUT",
          data: fileData,
          header: { "Content-Type": "image/jpeg" },
          success: r => {
            if (r.statusCode === 200 || r.statusCode === 204) {
              const list = [...this.data.disposeImages];
              list[index] = {
                ...list[index],
                url: publicUrl,          // ✅ 用 publicUrl 覆盖
                fileKey,
                progress: 100,
                isUploading: false
              };
              this.setData({ disposeImages: list });

              // ✅【新增】上传成功提示
              wx.showToast({ title: "图片上传成功", icon: "success" });
            } else {
              this.markUploadFail(index);
            }
          },
          fail: () => this.markUploadFail(index)
        });
      }
    });
  },

  markUploadFail(index) {
    const list = [...this.data.disposeImages];
    list[index] = {
      ...list[index],
      progress: -1,
      isUploading: false
    };
    this.setData({ disposeImages: list });
    wx.showToast({ title: "图片上传失败", icon: "none" });
  },

  /* ================= 删除图片 ================= */
/* ================= 删除图片（带确认弹窗） ================= */
deleteImage(e) {
  const index = e.currentTarget.dataset.index;
  const img = this.data.disposeImages[index];

  wx.showModal({
    title: "确认删除",
    content: "确定要删除这张整改图片吗？",
    confirmText: "删除",
    confirmColor: "#e64340",
    cancelText: "取消",
    success: res => {
      if (!res.confirm) return;

      // 1️⃣ 有 fileKey，先删 COS
      if (img?.fileKey) {
        wx.request({
          url: api.DeleteCosFile,
          method: "POST",
          data: { fileKey: img.fileKey },
          success: () => {
            wx.showToast({ title: "图片已删除", icon: "success" });
          },
          fail: () => {
            wx.showToast({ title: "云端删除失败", icon: "none" });
          }
        });
      }

      // 2️⃣ 删除前端列表
      const list = [...this.data.disposeImages];
      list.splice(index, 1);
      this.setData({ disposeImages: list });
    }
  });
},

  onDisposeInput(e) {
    this.setData({ disposeMethod: e.detail.value });
  },

  /* ================= 提交整改 ================= */
  submitDispose() {
    if (!this.data.recordId) {
      wx.showToast({ title: "未找到整改记录", icon: "none" });
      return;
    }

    if (!this.data.disposeMethod) {
      wx.showToast({ title: "请输入整改说明", icon: "none" });
      return;
    }

    if (this.data.disposeImages.some(i => i.isUploading)) {
      wx.showToast({ title: "图片正在上传", icon: "none" });
      return;
    }

    const images = this.data.disposeImages
      .filter(i => i.progress === 100)
      .map(i => i.url);

    wx.showLoading({ title: "提交中..." });

    wx.request({
      url: api.DisposeClockinRecord + this.data.recordId + "/submit_dispose/",
      method: "POST",
      header: {
        "Authorization": wx.getStorageSync("token"),
        "Content-Type": "application/json"
      },
      data: {
        dispose_images: images,
        dispose_method: this.data.disposeMethod
      },
      success: () => {
        wx.hideLoading();
        wx.showModal({
          title: "整改完成",
          content: "整改信息已提交",
          showCancel: false,
          success: () => wx.navigateBack()
        });
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: "提交失败", icon: "none" });
      }
    });
  },

  previewDisposeImage(e) {
    const index = e.currentTarget.dataset.index;
    wx.previewImage({
      current: this.data.disposeImages[index].url,
      urls: this.data.disposeImages.map(i => i.url)
    });
  },

  previewRecordImage(e) {
    const index = e.currentTarget.dataset.index;
    wx.previewImage({
      current: this.data.record.images[index],
      urls: this.data.record.images
    });
  },

  goBack() {
    wx.switchTab({ url: '/pages/home/home' });
  }
});
