const api = require("../../config/api");
const app = getApp();
const DEFAULT_CENTER_LON = 103.967465;
const DEFAULT_CENTER_LAT = 29.139857;
const DEFAULT_SCALE = 14;

const STATUS_ICON_MAP = {
  1: "/static/home/地点.png",
  2: "/static/home/地点2.png",
};

const CLOCKIN_ICON_MAP = {
  1: "/static/home/重要.png",
  2: "/static/home/重要2.png",
};

Page({
  data: {
    abnormalClockinCount: 0,
    longitude: DEFAULT_CENTER_LON,
    latitude: DEFAULT_CENTER_LAT,
    scale: DEFAULT_SCALE,
    markers: [],
    allMarkers: [],
    onlyMyReported: false,
    showPopup: false,
    selectedMarker: {},

    showClockinPopup: false,
    selectedClockinSpot: {},

    statusCountText: "",

    showRiskPoints: true,
    showClockinPoints: true,
  },
  
  onShow() {
    this.loadRiskData();
    this.loadClockinSpots();
  },

  loadRiskData() {
    wx.request({
      url: api.DamageInfoAPI,
      method: "GET",
      success: (res) => {
        const list = res.data?.results || [];
        const count = { 1: 0, 2: 0 };
        
        console.log('=== 风险点数据调试 ===');
        if (list.length > 0) {
          const firstItem = list[0];
          console.log('第一个风险点:', {
            id: firstItem.id,
            reporter: firstItem.reporter,
            reporterType: typeof firstItem.reporter
          });
          
          if (firstItem.reporter && typeof firstItem.reporter === 'object') {
            console.log('reporter 对象详情:', JSON.stringify(firstItem.reporter, null, 2));
          }
        }
        
        const riskMarkers = list
          .filter(i => [1, 2].includes(Number(i.status)))
          .map(item => {
            count[item.status]++;
            
            // 处理 reporter 字段
            let reporterName = '';
            let reporterId = '';
            let reporterObject = null;
            
            if (item.reporter) {
              if (typeof item.reporter === 'string') {
                reporterName = item.reporter;
              } else if (typeof item.reporter === 'object') {
                reporterObject = item.reporter;
                reporterName = item.reporter.userName || item.reporter.username || '';
                reporterId = item.reporter.id || '';
              }
            }
            
            return {
              id: item.id,
              latitude: Number(item.latitude),
              longitude: Number(item.longitude),
              title: item.location,
              iconPath: STATUS_ICON_MAP[item.status],
              width: 30,
              height: 30,
              DamageImages: item.DamageImages || [],
              status: Number(item.status),
              description: item.description,
              reporter: reporterName,  // 上报人姓名
              reporterId: reporterId,  // 上报人ID
              reporterObject: reporterObject,  // 完整的上报人对象
              DamageReportTime: item.DamageReportTime,
              isRiskPoint: true,  // 标记为风险点
            };
          });

        const statusCountText = `未整改（红色）有${count[1]}个，未核实（蓝色）有${count[2]}个`;

        const allMarkers = [...riskMarkers, ...this.data.allMarkers.filter(m => m.isClockinSpot)];

        this.setData({ allMarkers, statusCountText });
        this.filterMarkers();
      },
      fail: (err) => {
        console.error('加载风险数据失败:', err);
      }
    });
  },

  loadClockinSpots() {
    wx.request({
      url: api.ClockinSpotAPI,
      method: "GET",
      success: (res) => {
        const spots = res.data?.results || [];
  
        const spotMarkers = spots.map(item => ({
          id: 100000 + item.id,
          latitude: Number(item.latitude),
          longitude: Number(item.longitude),
  
          road_name: item.section,
          direction: item.direction,
          stake_no: `K${item.BigPilenumber}+${item.SmallPilenumber}`,
          risk_description: item.description,
          supplementary_location: item.Supplementarylocation,
          images: item.OriginalPic,
          latest_record: item.latest_record || {},
          NFC_id: item.NFC,
          
          title: item.section,
          iconPath: CLOCKIN_ICON_MAP[item.status] || CLOCKIN_ICON_MAP[1],
          width: 28,
          height: 28,
  
          isClockinSpot: true,
          status: Number(item.status),
        }));
  
        const allMarkers = [
          ...this.data.allMarkers.filter(m => m.isRiskPoint),
          ...spotMarkers
        ];
  
        this.setData({ allMarkers });
        this.filterMarkers();
        this.updateAbnormalClockinCount();
      },
      fail: (err) => {
        console.error('加载打卡点失败:', err);
      }
    });
  },
  updateAbnormalClockinCount() {
    const abnormalClockinCount = this.data.allMarkers.filter(
      m => m.isClockinSpot && Number(m.status) === 2
    ).length;

    this.setData({
      abnormalClockinCount
    });
  },
  togglePointType(e) {
    const type = e.currentTarget.dataset.type;
    if (type === 'risk') {
      this.setData({ showRiskPoints: !this.data.showRiskPoints });
    } else if (type === 'clockin') {
      this.setData({ showClockinPoints: !this.data.showClockinPoints });
    }
    this.filterMarkers();
  },

  filterMarkers() {
    const app = getApp();
    
    // 获取并解析用户信息
    let currentUser = null;
    try {
      const userInfo = app.globalData.userInfo;
      if (typeof userInfo === 'string') {
        currentUser = JSON.parse(userInfo);
      } else if (typeof userInfo === 'object') {
        currentUser = userInfo;
      }
    } catch (e) {
      console.error('解析用户信息失败:', e);
    }
    
    if (!currentUser) {
      console.log('用户信息未就绪，显示所有标记点');
      this.setData({ 
        markers: this.data.allMarkers.filter(m => {
          if (m.isClockinSpot && !this.data.showClockinPoints) return false;
          if (!m.isClockinSpot && !this.data.showRiskPoints) return false;
          return true;
        })
      });
      return;
    }
    
    const currentUserName = currentUser.userName || '';
    const currentUserId = currentUser.id ? currentUser.id.toString() : '';
    
    console.log('=== 过滤调试 ===');
    console.log('当前用户:', { userName: currentUserName, id: currentUserId });
    console.log('onlyMyReported:', this.data.onlyMyReported);
    
    const filteredMarkers = this.data.allMarkers.filter(m => {
      // 1️⃣ 打卡点开关
      if (m.isClockinSpot && !this.data.showClockinPoints) return false;

      // 2️⃣ 风险点开关
      if (!m.isClockinSpot && !this.data.showRiskPoints) return false;

      // 3️⃣ 我上报的过滤
      if (this.data.onlyMyReported && !m.isClockinSpot) {
        // 检查是否是本人上报
        const isMyReported = this.checkIsMyReported(m, currentUserName, currentUserId);
        
        if (!isMyReported) {
          return false;
        }
      }
      
      return true;
    });

    console.log(`过滤后显示 ${filteredMarkers.length} 个标记点`);
    this.setData({ markers: filteredMarkers });
  },
  
  checkIsMyReported(marker, currentUserName, currentUserId) {
    // 多种方式检查是否是本人上报
    
    // 方式1：比较 reporter 名称
    if (marker.reporter && currentUserName && 
        marker.reporter.trim() === currentUserName.trim()) {
      console.log(`标记点 ${marker.id}: 通过名称匹配 (${marker.reporter})`);
      return true;
    }
    
    // 方式2：比较 reporterId
    if (marker.reporterId && currentUserId && 
        marker.reporterId.toString() === currentUserId) {
      console.log(`标记点 ${marker.id}: 通过ID匹配 (${marker.reporterId})`);
      return true;
    }
    
    // 方式3：比较 reporterObject
    if (marker.reporterObject) {
      const reporterObj = marker.reporterObject;
      
      // 比较 userName
      if (reporterObj.userName && currentUserName && 
          reporterObj.userName.trim() === currentUserName.trim()) {
        console.log(`标记点 ${marker.id}: 通过对象名称匹配`);
        return true;
      }
      
      // 比较 id
      if (reporterObj.id && currentUserId && 
          reporterObj.id.toString() === currentUserId) {
        console.log(`标记点 ${marker.id}: 通过对象ID匹配`);
        return true;
      }
    }
    
    console.log(`标记点 ${marker.id}: 不是本人上报`);
    console.log('  标记点 reporter:', marker.reporter);
    console.log('  标记点 reporterId:', marker.reporterId);
    console.log('  当前用户 userName:', currentUserName);
    console.log('  当前用户 id:', currentUserId);
    
    return false;
  },

  onMarkerTap(e) {
    const marker = this.data.allMarkers.find(m => m.id === e.detail.markerId);
    if (!marker) return;
    if (marker.isClockinSpot) {
      this.setData({
        selectedClockinSpot: marker,
        showClockinPopup: true,
        showPopup: false,
      });
      return;
    }

    this.setData({
      selectedMarker: marker,
      showPopup: true,
      showClockinPopup: false,
    });
  },

  closePopup() { this.setData({ showPopup: false }); },
  closeClockinPopup() { this.setData({ showClockinPopup: false }); },

  goToDetail() {
    const { selectedMarker } = this.data;
    if (!selectedMarker || selectedMarker.id < 0) return;

    if (selectedMarker.status === 1) {
      const params = {
        id: selectedMarker.id || "",
        description: selectedMarker.description || "",
        location: selectedMarker.title || "",
        reporter: selectedMarker.reporter || "",
        reportTime: selectedMarker.DamageReportTime || "",
        images: JSON.stringify(selectedMarker.DamageImages || []),
      };

      const queryString = Object.entries(params)
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join("&");

      wx.navigateTo({
        url: `/pages/Detail/Detail?${queryString}`,
      });
    }

    if (selectedMarker.status === 2) {
      wx.navigateTo({ url: `/pages/check/check?id=${selectedMarker.id}` });
    }
  },

  toggleClockinStatus() {
    const spot = this.data.selectedClockinSpot;
    if (!spot) return;

    const newStatus = spot.status === 1 ? 2 : 1;
    spot.status = newStatus;

    const allMarkers = this.data.allMarkers.map(m => {
      if (m.isClockinSpot && m.id === spot.id) {
        return { ...m, status: newStatus, iconPath: CLOCKIN_ICON_MAP[newStatus] };
      }
      return m;
    });

    this.setData({ selectedClockinSpot: spot, allMarkers });
    this.filterMarkers();
    this.updateAbnormalClockinCount();
  },
  
  onClockin() {
    const spot = this.data.selectedClockinSpot;
    if (!spot || spot.status !== 1) return;
  
    wx.showModal({
      title: '确认打卡',
      content: `是否在【${spot.road_name} ${spot.stake_no}】进行打卡？`,
      success: (res) => {
        if (res.confirm) {
          wx.showToast({
            title: '打卡成功',
            icon: 'success'
          });
          
          this.updateClockinStatus(2);
        }
      }
    });
  },
  
  onRectify() {
    const spot = this.data.selectedClockinSpot;
    if (!spot || spot.status !== 2) return;
  
    wx.navigateTo({
      url: `/pages/disposeClockin/disposeClockin?id=${spot.id-100000}`
    });
  },
  
  updateClockinStatus(newStatus) {
    const spot = this.data.selectedClockinSpot;
    if (!spot) return;
  
    const updatedSpot = {
      ...spot,
      status: newStatus,
      iconPath: CLOCKIN_ICON_MAP[newStatus]
    };
  
    const allMarkers = this.data.allMarkers.map(m => {
      if (m.isClockinSpot && m.id === spot.id) {
        return { ...m, status: newStatus, iconPath: CLOCKIN_ICON_MAP[newStatus] };
      }
      return m;
    });
  
    this.setData({
      selectedClockinSpot: updatedSpot,
      allMarkers
    });
  
    this.filterMarkers();
    const abnormalClockinCount = this.data.allMarkers.filter(m =>
      m.isClockinSpot && m.status === 2
    ).length
    
    this.setData({
      markers: filteredMarkers,
      abnormalClockinCount
    })
  },
  
  goClockinPage() {
    const spot = this.data.selectedClockinSpot;
    if (!spot) return;
  
    wx.navigateTo({
      url: `/pages/clockin/clockin?data=${encodeURIComponent(JSON.stringify(spot))}`
    });
  },
  
  toggleMyReported() {
    this.setData({
      onlyMyReported: !this.data.onlyMyReported,
      showRiskPoints: true
    });
    
    console.log('切换"我上报的"状态:', this.data.onlyMyReported);
    this.filterMarkers();
  }
});