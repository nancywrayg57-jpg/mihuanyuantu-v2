/**
 * Phase 2: multi-account auth, TOTP, admin domain on top of V3Store.
 */
(function (global) {
  const S = () => global.V3Store;
  const DEMO_TOTP = "123456";
  const basePresets = global.V3_CAMERA_PRESETS_405?.slice();
  let loadedPresetState;

  const DEMO_ACCOUNTS = [
    {
      email: "merchant@demo.mhyt",
      password: "Demo@2026",
      displayName: "林晓宇",
      tenantName: "晓宇跨境铺货",
      role: "rp_merchant",
      totpBound: false,
      memberId: null,
      isOwner: true,
    },
    {
      email: "ops1@tenant.demo",
      password: "Demo@2026",
      displayName: "运营-小陈",
      tenantName: "晓宇跨境铺货",
      role: "rp_merchant",
      totpBound: false,
      memberId: "tm_01",
      isOwner: false,
    },
    {
      email: "vis@tenant.demo",
      password: "Demo@2026",
      displayName: "视觉-小美",
      tenantName: "晓宇跨境铺货",
      role: "rp_merchant",
      totpBound: false,
      memberId: "tm_03",
      isOwner: false,
    },
    {
      email: "support@demo.mhyt",
      password: "Demo@2026",
      displayName: "周客服",
      tenantName: "平台订单客服",
      role: "rp_order_support",
      totpBound: true,
    },
    {
      email: "tech@demo.mhyt",
      password: "Demo@2026",
      displayName: "陈技术",
      tenantName: "平台技术支持",
      role: "rp_tech_support",
      totpBound: true,
    },
    {
      email: "admin@demo.mhyt",
      password: "Demo@2026",
      displayName: "王管理",
      tenantName: "平台管理员",
      role: "rp_admin",
      totpBound: true,
    },
    {
      email: "admin-nobind@demo.mhyt",
      password: "Demo@2026",
      displayName: "未绑定管理员",
      tenantName: "平台管理员",
      role: "rp_admin",
      totpBound: false,
    },
  ];

  // 原型偏离 · 管理员授权：全角色默认落地首页
  const ROLE_HOME = {
    rp_merchant: "#/home",
    rp_order_support: "#/home",
    rp_tech_support: "#/home",
    rp_admin: "#/home",
  };

  function nowIso() {
    return new Date().toISOString();
  }

  function uid(prefix) {
    return (global.V3Ids && global.V3Ids.make(prefix)) || `${prefix}-${Date.now().toString(36)}`;
  }

  function seedAdmin() {
    return {
      teamMembers: [
        {
          id: "tm_01",
          name: "运营-小陈",
          email: "ops1@tenant.demo",
          engines: ["standard"],
          dailyLimit: 100,
          usedToday: 24,
          status: "ACTIVE",
        },
        {
          id: "tm_02",
          name: "运营-小李",
          email: "ops2@tenant.demo",
          engines: ["standard", "pro"],
          dailyLimit: 200,
          usedToday: 180,
          status: "ACTIVE",
        },
        {
          id: "tm_03",
          name: "视觉-小美",
          email: "vis@tenant.demo",
          engines: ["standard", "pro", "max"],
          dailyLimit: 50,
          usedToday: 50,
          status: "QUOTA_HIT",
        },
      ],
      deviceTemplates: [
        {
          id: "dev_01",
          name: "iPhone15Pro_IMG_0001.dng",
          displayName: "Apple iPhone 15 Pro · IMG_0001",
          device_brand: "Apple",
          device_model: "iPhone 15 Pro",
          device_type: "phone",
          subsampling: "4:2:2",
          dqt_luma_hash: "a7c3e91f",
          dqt_chroma_hash: "b12d4e80",
          dqt_status: "extracted",
          makernote_present: true,
          makernote_sample_key: "Apple_iPhone15Pro_MN_v3",
          icc_valid: true,
          exif_validate_passed: true,
          validate: "PASS",
          status: "ACTIVE",
          updatedAt: nowIso(),
          companionPresetIds: [1061],
          defaultCompanionPresetId: 1061,
          sample_exif: {
            Make: "Apple",
            Model: "iPhone 15 Pro",
            LensMake: "Apple",
            LensModel: "iPhone 15 Pro back triple camera 6.86mm f/1.78",
            MaxApertureValue: 1.78,
            FocalLength: "6.86 mm",
            FocalLengthIn35mmFormat: "24 mm",
            FNumber: 1.78,
            ExposureTime: "1/120",
            ISO: 64,
            ExposureMode: "Auto",
            ExposureProgram: "Program AE",
            MeteringMode: "Multi-segment",
            WhiteBalance: "Auto",
            LightSource: "Auto",
            Flash: "Off, Did not fire",
            SceneCaptureType: "Standard",
            SubjectDistance: "0.8",
            ColorSpace: "sRGB",
            ExifImageWidth: 4032,
            ExifImageHeight: 3024,
            Orientation: "Horizontal (normal)",
            ExposureCompensation: "0",
            DateTime: "2026:03:12 14:22:08",
            DateTimeOriginal: "2026:03:12 14:22:08",
            CreateDate: "2026:03:12 14:22:08",
            ModifyDate: "2026:03:12 14:22:08",
            Software: "17.4.1",
            Artist: "Demo Photographer",
            Copyright: "Copyright Demo",
            ImageDescription: "iPhone 15 Pro product sample",
            GPSLatitude: "31 deg 13' 12.00\" N",
            GPSLongitude: "121 deg 28' 24.00\" E",
            GPSAltitude: 12,
            GPSMode: "fixed",
          },
        },
        {
          id: "dev_01b",
          name: "iPhone15Pro_IMG_0088.dng",
          displayName: "Apple iPhone 15 Pro · IMG_0088",
          device_brand: "Apple",
          device_model: "iPhone 15 Pro",
          device_type: "phone",
          subsampling: "4:2:2",
          dqt_luma_hash: "a8d4f02e",
          dqt_chroma_hash: "b23e5f91",
          dqt_status: "extracted",
          makernote_present: true,
          makernote_sample_key: "Apple_iPhone15Pro_MN_v3b",
          icc_valid: true,
          exif_validate_passed: true,
          validate: "PASS",
          status: "ACTIVE",
          updatedAt: nowIso(),
          sample_exif: {
            Make: "Apple",
            Model: "iPhone 15 Pro",
            LensMake: "Apple",
            LensModel: "iPhone 15 Pro back triple camera 6.86mm f/1.78",
            MaxApertureValue: 1.78,
            FocalLength: "6.86 mm",
            FocalLengthIn35mmFormat: "24 mm",
            FNumber: 1.78,
            ExposureTime: "1/100",
            ISO: 80,
            ExposureMode: "Auto",
            ExposureProgram: "Program AE",
            MeteringMode: "Multi-segment",
            WhiteBalance: "Auto",
            LightSource: "Auto",
            Flash: "Off, Did not fire",
            SceneCaptureType: "Standard",
            SubjectDistance: "1.2",
            ColorSpace: "sRGB",
            ExifImageWidth: 4032,
            ExifImageHeight: 3024,
            Orientation: "Horizontal (normal)",
            ExposureCompensation: "0",
            DateTime: "2026:04:02 09:18:33",
            DateTimeOriginal: "2026:04:02 09:18:33",
            CreateDate: "2026:04:02 09:18:33",
            ModifyDate: "2026:04:02 09:18:33",
            Software: "17.4.1",
            Artist: "Demo Photographer",
            Copyright: "Copyright Demo",
            ImageDescription: "iPhone 15 Pro product sample B",
            GPSLatitude: "31 deg 13' 12.00\" N",
            GPSLongitude: "121 deg 28' 24.00\" E",
            GPSAltitude: 12,
            GPSMode: "fixed",
          },
        },
        {
          id: "dev_02",
          name: "Sony_A7M4_DSC00042.ARW",
          displayName: "Sony ILCE-7M4 · DSC00042",
          device_brand: "Sony",
          device_model: "ILCE-7M4",
          device_type: "mirrorless",
          subsampling: "4:2:0",
          dqt_luma_hash: "c84f11aa",
          dqt_chroma_hash: "d903bb21",
          dqt_status: "extracted",
          makernote_present: true,
          makernote_sample_key: "Sony_ILCE7M4_MN_v1",
          icc_valid: true,
          exif_validate_passed: true,
          validate: "PASS",
          status: "DRAFT",
          updatedAt: nowIso(),
          sample_exif: {
            Make: "Sony",
            Model: "ILCE-7M4",
            LensMake: "Sony",
            LensModel: "FE 24-70mm F2.8 GM II",
            MaxApertureValue: 2.8,
            FocalLength: "50 mm",
            FocalLengthIn35mmFormat: "50 mm",
            FocalPlaneXResolution: 5300,
            FocalPlaneYResolution: 5300,
            FocalPlaneResolutionUnit: 2,
            FNumber: 2.8,
            ExposureTime: "1/200",
            ISO: 100,
            ExposureMode: "Manual",
            ExposureProgram: "Manual",
            MeteringMode: "Multi-segment",
            WhiteBalance: "Daylight",
            LightSource: "Daylight",
            Flash: "Off, Did not fire",
            SceneCaptureType: "Standard",
            SubjectDistance: "1.5",
            ColorSpace: "Adobe RGB",
            ExifImageWidth: 7008,
            ExifImageHeight: 4672,
            Orientation: "Horizontal (normal)",
            ExposureCompensation: "-0.3",
            DateTime: "2026:02:28 10:05:41",
            DateTimeOriginal: "2026:02:28 10:05:41",
            CreateDate: "2026:02:28 10:05:41",
            ModifyDate: "2026:02:28 10:05:41",
            Software: "ILCE-7M4 v2.01",
            Artist: "Studio Demo",
            Copyright: "Copyright Studio Demo",
            ImageDescription: "Sony A7M4 product sample",
            GPSLatitude: null,
            GPSLongitude: null,
            GPSAltitude: null,
            GPSMode: "none",
          },
        },
        {
          id: "dev_03",
          name: "corrupt_sample.jpg",
          displayName: "未知设备 · corrupt_sample",
          device_brand: "—",
          device_model: "未知设备",
          device_type: "phone",
          subsampling: null,
          dqt_luma_hash: null,
          dqt_chroma_hash: null,
          dqt_status: "invalid",
          makernote_present: false,
          makernote_sample_key: null,
          icc_valid: false,
          exif_validate_passed: false,
          validate: "FAIL",
          status: "DRAFT",
          updatedAt: nowIso(),
          failReason: "exiftool -validate 返回 Error：JPEG DQT 损坏，MakerNote/ICC 未提取",
        },
      ],
      recipes: [
        {
          id: "rcp_amazon",
          platform: "amazon",
          allowedDeviceIds: ["dev_01", "dev_01b"],
          name: "Amazon 2000 纯白底",
          pureWhiteBg: true,
          targetSize: "2000×2000",
          maxFileSizeMb: 10,
          subjectRatio: "主体占比 ≥ 85%",
          constraints: "背景须为纯白 RGB(255,255,255)；边缘无杂色阴影",
          enabled: true,
          hotUpdatedAt: nowIso(),
        },
        {
          id: "rcp_temu",
          platform: "temu",
          allowedDeviceIds: ["dev_01"],
          name: "Temu 1200 净底",
          pureWhiteBg: true,
          targetSize: "1200×1200",
          maxFileSizeMb: 5,
          subjectRatio: "主体居中，四周留白适中",
          constraints: "净白底；文件体积严格控制",
          enabled: true,
          hotUpdatedAt: nowIso(),
        },
        {
          id: "rcp_tiktok",
          platform: "tiktok",
          allowedDeviceIds: ["dev_01"],
          name: "TikTok 自然光",
          pureWhiteBg: false,
          targetSize: "1200×1200",
          maxFileSizeMb: 8,
          subjectRatio: "主体清晰可见",
          constraints: "自然光手持实拍风格；允许轻度环境背景",
          enabled: false,
          hotUpdatedAt: null,
        },
        {
          id: "rcp_shopify",
          platform: "shopify",
          allowedDeviceIds: ["dev_01"],
          name: "Shopify 杂志棚拍",
          pureWhiteBg: false,
          targetSize: "2048×2048",
          maxFileSizeMb: 12,
          subjectRatio: "商品占比约 70%–90%",
          constraints: "棚拍光比可控；非强制纯白底",
          enabled: false,
          hotUpdatedAt: null,
        },
        {
          id: "rcp_ebay",
          platform: "ebay",
          allowedDeviceIds: ["dev_01"],
          name: "eBay 1600 净底主图",
          pureWhiteBg: true,
          targetSize: "1600×1600",
          maxFileSizeMb: 7,
          subjectRatio: "主体居中清晰",
          constraints: "净白底；边缘无裁切",
          enabled: true,
          hotUpdatedAt: nowIso(),
        },
        {
          id: "rcp_walmart",
          platform: "walmart",
          allowedDeviceIds: ["dev_01"],
          name: "Walmart 2000 白底",
          pureWhiteBg: true,
          targetSize: "2000×2000",
          maxFileSizeMb: 10,
          subjectRatio: "主体占比 ≥ 80%",
          constraints: "纯白底；无水印",
          enabled: true,
          hotUpdatedAt: nowIso(),
        },
        {
          id: "rcp_lazada",
          platform: "lazada",
          allowedDeviceIds: ["dev_01"],
          name: "Lazada 1200 跨境主图",
          pureWhiteBg: true,
          targetSize: "1200×1200",
          maxFileSizeMb: 5,
          subjectRatio: "主体完整可见",
          constraints: "白底或浅灰底；文件体积控",
          enabled: true,
          hotUpdatedAt: nowIso(),
        },
        {
          id: "rcp_indep_2048",
          platform: "independent",
          allowedDeviceIds: ["dev_01"],
          name: "Independent Store 2048",
          pureWhiteBg: false,
          targetSize: "2048×2048",
          maxFileSizeMb: 12,
          subjectRatio: "商品占比约 70%–90%",
          constraints: "独立站通用主图；棚拍或自然光",
          enabled: true,
          hotUpdatedAt: nowIso(),
        },
        {
          id: "rcp_brand_white",
          platform: "brand",
          allowedDeviceIds: ["dev_01"],
          name: "Brand Site 白底主图",
          pureWhiteBg: true,
          targetSize: "2000×2000",
          maxFileSizeMb: 8,
          subjectRatio: "主体占比 ≥ 85%",
          constraints: "品牌站白底主图；无促销角标",
          enabled: true,
          hotUpdatedAt: nowIso(),
        },
        {
          id: "rcp_shopee",
          platform: "shopee",
          allowedDeviceIds: ["dev_01"],
          name: "Shopee 800 方图",
          pureWhiteBg: true,
          targetSize: "800×800",
          maxFileSizeMb: 2,
          subjectRatio: "主体居中",
          constraints: "小图清晰；体积严格",
          enabled: false,
          hotUpdatedAt: null,
        },
      ],
      monitor: {
        queues: {
          q_isp_cpu: { depth: 3, p95: 4.2, status: "OK" },
          q_isp_gpu: { depth: 0, p95: null, status: "IDLE" },
          q_verify_max: { depth: 0, p95: null, status: "IDLE" },
          q_zip_webhook: { depth: 1, p95: 12.0, status: "OK" },
        },
        egress: { active: "primary", primary: "us-west-self", backup: "eu-central-self" },
        margin: 0.74,
        rate429: 0.002,
        alerts: [],
      },
      orders: [
        {
          id: (global.V3Ids && global.V3Ids.seed("ORD", "1001")) || "ORD-SEED-1001",
          tenant: "晓宇跨境铺货",
          type: "SANDBOX_TOPUP",
          amount: 1499,
          status: "SANDBOX_PAID",
          createdAt: nowIso(),
        },
        {
          id: (global.V3Ids && global.V3Ids.seed("ORD", "1002")) || "ORD-SEED-1002",
          tenant: "独立站品牌-思琪",
          type: "SANDBOX_TOPUP",
          amount: 299,
          status: "SANDBOX_PENDING",
          createdAt: nowIso(),
        },
        {
          id: (global.V3Ids && global.V3Ids.seed("ORD", "1003")) || "ORD-SEED-1003",
          tenant: "店群-许振邦",
          type: "SANDBOX_ELASTIC",
          amount: 599,
          status: "SANDBOX_PAID",
          createdAt: nowIso(),
        },
      ],
      appeals: [
        {
          id: (global.V3Ids && global.V3Ids.seed("APL", "0001")) || "APL-SEED-0001",
          tenant: "晓宇跨境铺货",
          submitterEmail: "merchant@demo.mhyt",
          submitterName: "晓宇（主账号）",
          type: "LOCK_IMAGE",
          status: "OPEN",
          summary: "成图被锁，申请人工处理",
          description: "批量出图后成品被平台锁图，请协助排查。",
          screenshots: [],
          createdAt: nowIso(),
        },
        {
          id: (global.V3Ids && global.V3Ids.seed("APL", "0002")) || "APL-SEED-0002",
          tenant: "店群-许振邦",
          submitterEmail: "ops@demo.mhyt",
          submitterName: "许振邦",
          type: "UNFREEZE",
          status: "IN_REVIEW",
          summary: "拒付冻结解封申请",
          description: "",
          screenshots: [],
          createdAt: nowIso(),
        },
        {
          id: (global.V3Ids && global.V3Ids.seed("APL", "0003")) || "APL-SEED-0003",
          tenant: "独立站品牌-思琪",
          submitterEmail: "brand@demo.mhyt",
          submitterName: "思琪",
          type: "CREDIT_ISSUE",
          status: "OPEN",
          summary: "充值未到账咨询",
          description: "",
          screenshots: [],
          createdAt: nowIso(),
        },
        {
          id: (global.V3Ids && global.V3Ids.seed("APL", "0004")) || "APL-SEED-0004",
          tenant: "晓宇跨境铺货",
          submitterEmail: "merchant@demo.mhyt",
          submitterName: "晓宇（主账号）",
          type: "OTHER",
          status: "CLOSED",
          summary: "咨询导出命名规则",
          description: "",
          screenshots: [],
          createdAt: nowIso(),
        },
        {
          id: (global.V3Ids && global.V3Ids.seed("APL", "0005")) || "APL-SEED-0005",
          tenant: "店群-许振邦",
          submitterEmail: "ops@demo.mhyt",
          submitterName: "许振邦",
          type: "ACCOUNT_ISSUE",
          status: "OPEN",
          summary: "无法登录 / 重置密码咨询",
          description: "子账号无法登录，需重置密码。",
          screenshots: [],
          createdAt: nowIso(),
        },
      ],
      securityChecklist: [],
      tenants: [],
      adminLedger: [
        {
          id: "aled_seed_1",
          at: nowIso(),
          type: "CONSUMED",
          user: "merchant@demo.mhyt",
          batchId: "BAT-SEED-001",
          taskId: "TSK-SEED-001",
          tier: "standard",
          amount: -1,
          note: "任务消费 · Standard",
        },
        {
          id: "aled_seed_2",
          at: nowIso(),
          type: "RELEASED",
          user: "merchant@demo.mhyt",
          batchId: "BAT-SEED-001",
          taskId: "TSK-SEED-002",
          tier: "pro",
          amount: 3,
          note: "失败退回积分",
        },
        {
          id: "aled_seed_3",
          at: nowIso(),
          type: "CREDIT_ADJUST",
          user: "support@demo.mhyt",
          batchId: null,
          taskId: null,
          tier: null,
          amount: 10,
          note: "客服调整积分",
          orderId: "ORD-SEED-1001",
        },
        {
          id: "aled_seed_4",
          at: nowIso(),
          type: "TOPUP",
          user: "merchant@demo.mhyt",
          batchId: null,
          taskId: null,
          tier: null,
          amount: 50,
          note: "充值入账 · 弹性包",
          orderId: "ORD-SEED-1002",
        },
      ],
    };
  }

  function ensureAdminShape(state) {
    const seed = seedAdmin();
    Object.keys(seed).forEach((k) => {
      if (state[k] == null) state[k] = seed[k];
    });
    if (!Array.isArray(state.appeals)) state.appeals = [];
    // Q1=C：补种「账号问题」演示工单（旧本地缓存无此条时）
    if (!state.appeals.some((a) => a && a.type === "ACCOUNT_ISSUE")) {
      const seedAcc = (seed.appeals || []).find((a) => a.type === "ACCOUNT_ISSUE");
      if (seedAcc) state.appeals.unshift({ ...seedAcc, createdAt: seedAcc.createdAt || nowIso() });
    }
    if (!Array.isArray(state.adminLedger)) state.adminLedger = [];
    if (!Array.isArray(state.systemLogs)) state.systemLogs = [];
    // 账户流水仅保留积分变动；系统类迁入 systemLogs
    if (state.adminLedger.length) {
      const keep = [];
      state.adminLedger.forEach((e) => {
        if (isCreditLedgerEntry(e)) keep.push(e);
        else {
          state.systemLogs.unshift({
            at: e.at || nowIso(),
            level: "INFO",
            actor: e.user || "system",
            message: e.note || e.type || "系统操作",
            type: e.type || null,
          });
        }
      });
      state.adminLedger = keep;
    }
    if (!state.adminLedger.length && seed.adminLedger && seed.adminLedger.length) {
      state.adminLedger = seed.adminLedger.map((e) => ({ ...e }));
    }
    if (!Array.isArray(state.systemAccounts)) {
      state.systemAccounts = (DEMO_ACCOUNTS || []).filter((a) => a.role !== "rp_merchant").map((a, i) => ({
        id: "sys_" + (i + 1),
        email: a.email,
        displayName: a.displayName || a.email,
        role: a.role,
        status: "ACTIVE",
      }));
    }
    if (!Array.isArray(state.tenants) || !state.tenants.length) {
      state.tenants = [
        {
          id: "ten_01",
          name: "晓宇跨境铺货",
          ownerEmail: "merchant@demo.mhyt",
          ownerName: "林晓宇",
          status: "ACTIVE",
          members: [
            { id: "tm_owner_01", name: "林晓宇", email: "merchant@demo.mhyt", role: "所有者", engines: ["standard", "pro", "max"], status: "ACTIVE" },
            { id: "tm_01", name: "运营-小陈", email: "ops1@tenant.demo", role: "子账号", engines: ["standard", "pro"], status: "ACTIVE" },
            { id: "tm_02", name: "运营-小李", email: "ops2@tenant.demo", role: "子账号", engines: ["standard", "pro"], status: "ACTIVE" },
            { id: "tm_03", name: "视觉-小美", email: "vis@tenant.demo", role: "子账号", engines: ["standard", "pro", "max"], status: "QUOTA_HIT" },
          ],
        },
        {
          id: "ten_02",
          name: "独立站品牌-思琪",
          ownerEmail: "siqi@brand.demo",
          ownerName: "思琪",
          status: "ACTIVE",
          members: [
            { id: "tm_b1", name: "思琪", email: "siqi@brand.demo", role: "所有者", engines: ["standard", "pro"], status: "ACTIVE" },
            { id: "tm_b2", name: "设计-阿凯", email: "kai@brand.demo", role: "子账号", engines: ["standard"], status: "ACTIVE" },
          ],
        },
        {
          id: "ten_03",
          name: "店群-许振邦",
          ownerEmail: "xzb@shops.demo",
          ownerName: "许振邦",
          status: "ACTIVE",
          members: [
            { id: "tm_c1", name: "许振邦", email: "xzb@shops.demo", role: "所有者", engines: ["standard", "pro", "max"], status: "ACTIVE" },
            { id: "tm_c2", name: "店长-阿伟", email: "wei@shops.demo", role: "子账号", engines: ["standard", "pro"], status: "DISABLED" },
            { id: "tm_c3", name: "运营-小周", email: "zhou@shops.demo", role: "子账号", engines: ["standard"], status: "ACTIVE" },
          ],
        },
        {
          id: "ten_04",
          name: "出海精铺-南星",
          ownerEmail: "nanxing@ocean.demo",
          ownerName: "南星",
          status: "FROZEN",
          members: [
            { id: "tm_d1", name: "南星", email: "nanxing@ocean.demo", role: "所有者", engines: ["standard"], status: "DISABLED" },
          ],
        },
      ];
    }
    (state.tenants || []).forEach((t) => {
      if (t.status === "SUSPENDED") t.status = "FROZEN";
    });
    if (!Array.isArray(state.systemDict) || !state.systemDict.length) {
      state.systemDict = [
        { key: "tier.standard.cost", value: "1", note: "Standard 积分单价", category: "计费" },
        { key: "tier.pro.cost", value: "3", note: "Pro 积分单价", category: "计费" },
        { key: "tier.max.cost", value: "5", note: "MAX 积分单价", category: "计费" },
        { key: "billing.adjust.threshold", value: "500", note: "大额调整阈值（积分）", category: "计费" },
        { key: "batch.limit.default", value: "200", note: "默认单批上限", category: "批处理" },
        { key: "batch.url.import.max", value: "100", note: "URL 单次导入上限", category: "批处理" },
        { key: "batch.api.pull.max", value: "100", note: "API 单次拉取上限", category: "批处理" },
        { key: "engine.standard.timeout_sec", value: "120", note: "Standard 超时（秒）", category: "引擎" },
        { key: "engine.pro.timeout_sec", value: "180", note: "Pro 超时（秒）", category: "引擎" },
        { key: "engine.max.timeout_sec", value: "300", note: "MAX 超时（秒）", category: "引擎" },
        { key: "engine.concurrency", value: "4", note: "引擎并发占位", category: "引擎" },
        { key: "site.name", value: "蜜獾原图", note: "站点显示名", category: "其它" },
        { key: "site.support_email", value: "support@demo.mhyt", note: "客服邮箱", category: "其它" },
      ];
    } else {
      const CAT_HINT = [
        [/tier\.|billing\.|cost|adjust/, "计费"],
        [/batch\.|url\.|api\.pull/, "批处理"],
        [/engine\./, "引擎"],
      ];
      state.systemDict.forEach((d) => {
        if (d.category) return;
        const hit = CAT_HINT.find(([re]) => re.test(d.key || ""));
        d.category = hit ? hit[1] : "其它";
      });
      const keys = new Set(state.systemDict.map((d) => d.key));
      const extras = [
        { key: "billing.adjust.threshold", value: "500", note: "大额调整阈值（积分）", category: "计费" },
        { key: "batch.url.import.max", value: "100", note: "URL 单次导入上限", category: "批处理" },
        { key: "batch.api.pull.max", value: "100", note: "API 单次拉取上限", category: "批处理" },
        { key: "engine.standard.timeout_sec", value: "120", note: "Standard 超时（秒）", category: "引擎" },
        { key: "engine.pro.timeout_sec", value: "180", note: "Pro 超时（秒）", category: "引擎" },
        { key: "engine.max.timeout_sec", value: "300", note: "MAX 超时（秒）", category: "引擎" },
        { key: "engine.concurrency", value: "4", note: "引擎并发占位", category: "引擎" },
        { key: "site.name", value: "蜜獾原图", note: "站点显示名", category: "其它" },
        { key: "site.support_email", value: "support@demo.mhyt", note: "客服邮箱", category: "其它" },
      ];
      extras.forEach((x) => {
        if (!keys.has(x.key)) state.systemDict.push(x);
      });
    }
    const presetOptions = global.V3PresetFormOptions;
    for (const [field, { key, defaults, note }] of Object.entries(presetOptions?.dictionary || {})) {
      const row = state.systemDict.find((entry) => entry.key === key);
      if (!row) {
        state.systemDict.push({ key, value: defaults.join(", "), note, category: "拍摄参数" });
      } else if (field === "iso") {
        row.value = presetOptions.dictionaryValues(field, row.value).join(", ");
        row.note = note;
      }
    }
    if (!Array.isArray(state.systemLogs)) {
      state.systemLogs = [
        { at: nowIso(), level: "INFO", actor: "system", message: "系统启动完成" },
        { at: nowIso(), level: "INFO", actor: "admin@demo.mhyt", message: "管理员登录" },
        { at: nowIso(), level: "WARN", actor: "system", message: "外部验真链路短暂超时后已恢复" },
      ];
    }
    if (!state.cameraPresetState) state.cameraPresetState = {};
    if (basePresets && loadedPresetState !== state.cameraPresetState) {
      loadedPresetState = state.cameraPresetState;
      const stored = new Map(Object.values(loadedPresetState).filter((entry) => entry?.preset).map(({ preset }) => [String(preset.id), preset]));
      const catalog = basePresets.map((preset) => {
        const key = String(preset.id);
        const edited = stored.get(key);
        stored.delete(key);
        return edited || preset;
      });
      const added = [...stored.values()].sort((a, b) => Number(b.id) - Number(a.id));
      global.V3_CAMERA_PRESETS_405.splice(0, global.V3_CAMERA_PRESETS_405.length, ...added, ...catalog);
    }
    (state.deviceTemplates || []).forEach((d) => {
      if (!d.device_brand) {
        if (/iphone|apple/i.test(d.device_model || d.name || "")) d.device_brand = "Apple";
        else if (/ilce|sony|a7/i.test(d.device_model || d.name || "")) d.device_brand = "Sony";
        else if (/canon|eos/i.test(d.device_model || d.name || "")) d.device_brand = "Canon";
        else d.device_brand = d.device_brand || "—";
      }
    });
    // 正式口径：规格「允许真机」多选；配套仅挂真机；商家自行选真机/配套
    if (!state._allowedDevicesV2Migrated) {
      const seedRecipeById = Object.fromEntries((seed.recipes || []).map((r) => [r.id, r]));
      (state.recipes || []).forEach((r) => {
        const base = seedRecipeById[r.id];
        if (!Array.isArray(r.allowedDeviceIds)) {
          if (Array.isArray(base && base.allowedDeviceIds)) {
            r.allowedDeviceIds = base.allowedDeviceIds.slice();
          } else if (r.defaultDeviceId) {
            r.allowedDeviceIds = [r.defaultDeviceId];
          } else if (base && base.defaultDeviceId) {
            r.allowedDeviceIds = [base.defaultDeviceId];
          } else {
            r.allowedDeviceIds = [];
          }
        }
        // 旧规格级预设 → 迁到允许列表首台真机配套
        const legacyPreset = r.companionPresetId || r.defaultPresetId || null;
        const firstDevId = r.allowedDeviceIds[0];
        if (legacyPreset && firstDevId) {
          const d = (state.deviceTemplates || []).find((x) => x.id === firstDevId);
          if (d) {
            if (!Array.isArray(d.companionPresetIds)) d.companionPresetIds = [];
            if (!d.companionPresetIds.map(String).includes(String(legacyPreset))) {
              d.companionPresetIds.push(legacyPreset);
            }
            if (d.defaultCompanionPresetId == null) d.defaultCompanionPresetId = legacyPreset;
          }
        }
        delete r.defaultDeviceId;
        delete r.defaultPresetId;
        delete r.companionPresetId;
      });
      (state.deviceTemplates || []).forEach((d) => {
        const seedDev = (seed.deviceTemplates || []).find((x) => x.id === d.id);
        if (seedDev) {
          if (!Array.isArray(d.companionPresetIds) && Array.isArray(seedDev.companionPresetIds)) {
            d.companionPresetIds = seedDev.companionPresetIds.slice();
          }
          if (d.defaultCompanionPresetId == null && seedDev.defaultCompanionPresetId != null) {
            d.defaultCompanionPresetId = seedDev.defaultCompanionPresetId;
          }
        }
        if (!Array.isArray(d.companionPresetIds)) d.companionPresetIds = [];
        if (d.companionPresetId != null && d.defaultCompanionPresetId == null) {
          d.defaultCompanionPresetId = d.companionPresetId;
        }
        if (
          d.defaultCompanionPresetId != null &&
          !d.companionPresetIds.map(String).includes(String(d.defaultCompanionPresetId))
        ) {
          d.companionPresetIds.push(d.defaultCompanionPresetId);
        }
        if (d.companionPresetIds.length === 1 && d.defaultCompanionPresetId == null) {
          d.defaultCompanionPresetId = d.companionPresetIds[0];
        }
        delete d.companionPresetId;
      });
      if (state.cameraPresetState) {
        Object.keys(state.cameraPresetState).forEach((pid) => {
          const st = state.cameraPresetState[pid];
          if (st && "ownerDeviceId" in st) delete st.ownerDeviceId;
        });
      }
      state._allowedDevicesV2Migrated = true;
      delete state._deviceCompanionOnlyMigrated;
      delete state._deviceCompanionMigrated;
      delete state._q4bRecipeBindMigrated;
    }
    (state.recipes || []).forEach((r) => {
      delete r.defaultPresetId;
      delete r.companionPresetId;
      delete r.defaultDeviceId;
      if (!Array.isArray(r.allowedDeviceIds)) r.allowedDeviceIds = [];
      const devices = state.deviceTemplates || [];
      r.allowedDeviceIds = r.allowedDeviceIds.filter((id) => {
        const d = devices.find((x) => x.id === id);
        return (
          d &&
          (d.status === "ACTIVE" || d.status === "PUBLISHED") &&
          (d.validate === "PASS" || d.exif_validate_passed === true)
        );
      });
    });
    // 补种新增示例规格（本地缓存可能缺 id）
    if (!Array.isArray(state.recipes)) state.recipes = [];
    (seed.recipes || []).forEach((sr) => {
      if (!state.recipes.some((r) => r.id === sr.id)) {
        state.recipes.push({ ...sr, allowedDeviceIds: (sr.allowedDeviceIds || []).slice() });
      }
    });
    (state.deviceTemplates || []).forEach((d) => {
      if (!d.device_model_native) {
        d.device_model_native = d.device_model || (d.sample_exif && d.sample_exif.Model) || null;
      }
      ensureDeviceDisplayName(d);
    });
    // 补种同型号第二台真机等新增种子
    (seed.deviceTemplates || []).forEach((sd) => {
      if (!(state.deviceTemplates || []).some((d) => d.id === sd.id)) {
        state.deviceTemplates.push({ ...sd });
      } else {
        const cur = state.deviceTemplates.find((d) => d.id === sd.id);
        if (cur && sd.displayName && !String(cur.displayName || "").trim()) {
          cur.displayName = sd.displayName;
        }
      }
    });
    // 规格允许列表补入新真机（如 amazon 含 dev_01b）
    (seed.recipes || []).forEach((sr) => {
      const r = (state.recipes || []).find((x) => x.id === sr.id);
      if (!r || !Array.isArray(sr.allowedDeviceIds)) return;
      if (!Array.isArray(r.allowedDeviceIds)) r.allowedDeviceIds = [];
      sr.allowedDeviceIds.forEach((id) => {
        if (!r.allowedDeviceIds.includes(id)) r.allowedDeviceIds.push(id);
      });
    });
    (state.deviceTemplates || []).forEach((d) => ensureDeviceDisplayName(d));
    (state.deviceTemplates || []).forEach((d) => {
      {
        const seedDev = (seed.deviceTemplates || []).find((x) => x.id === d.id);
        if (seedDev && seedDev.sample_exif) {
          if (!d.sample_exif) d.sample_exif = { ...seedDev.sample_exif };
          else {
            // 补齐样张 EXIF 缺键（对齐旧仓写入面）
            Object.keys(seedDev.sample_exif).forEach((k) => {
              if (!(k in d.sample_exif) || d.sample_exif[k] == null || d.sample_exif[k] === "") {
                if (seedDev.sample_exif[k] != null && seedDev.sample_exif[k] !== "") {
                  d.sample_exif[k] = seedDev.sample_exif[k];
                }
              }
            });
          }
        }
      }
      if (!Array.isArray(d.companionPresetIds)) d.companionPresetIds = [];
      if (d.companionPresetId != null && d.defaultCompanionPresetId == null) {
        d.defaultCompanionPresetId = d.companionPresetId;
      }
      delete d.companionPresetId;
      if (
        d.defaultCompanionPresetId != null &&
        !d.companionPresetIds.map(String).includes(String(d.defaultCompanionPresetId))
      ) {
        d.companionPresetIds.push(d.defaultCompanionPresetId);
      }
      if (d.companionPresetIds.length === 1 && d.defaultCompanionPresetId == null) {
        d.defaultCompanionPresetId = d.companionPresetIds[0];
      }
      if (
        d.defaultCompanionPresetId != null &&
        !d.companionPresetIds.map(String).includes(String(d.defaultCompanionPresetId))
      ) {
        d.defaultCompanionPresetId =
          d.companionPresetIds.length === 1 ? d.companionPresetIds[0] : null;
      }
    });
    // 回填平台规格业务字段（旧本地缓存兼容）
    const recipeById = Object.fromEntries((seed.recipes || []).map((r) => [r.id, r]));
    (state.recipes || []).forEach((r) => {
      const base = recipeById[r.id] || recipeDefaultsForPlatform(String(r.platform || "").toLowerCase());
      if (r.pureWhiteBg == null) r.pureWhiteBg = base.pureWhiteBg;
      if (!r.targetSize) r.targetSize = base.targetSize;
      if (r.maxFileSizeMb == null) r.maxFileSizeMb = base.maxFileSizeMb;
      if (!r.subjectRatio) r.subjectRatio = base.subjectRatio;
      if (!r.constraints) r.constraints = base.constraints;
    });
    const deviceById = Object.fromEntries((seed.deviceTemplates || []).map((d) => [d.id, d]));
    const DROP_EXPOSURE = [
      "aperture",
      "iso",
      "shutter_speed",
      "focal_length",
      "white_balance",
      "lens_model",
      "metering_mode",
      "flash_mode",
      "camera_make",
      "category",
    ];
    (state.deviceTemplates || []).forEach((d) => {
      const base = deviceById[d.id] || {};
      // 旧字段迁移 → 指纹语义
      if (!d.device_model) d.device_model = d.camera_model || base.device_model || "—";
      if (!d.device_type) d.device_type = d.category || base.device_type || "phone";
      if (d.subsampling == null && base.subsampling != null) d.subsampling = base.subsampling;
      if (d.dqt_luma_hash == null && base.dqt_luma_hash != null) d.dqt_luma_hash = base.dqt_luma_hash;
      if (d.dqt_chroma_hash == null && base.dqt_chroma_hash != null) d.dqt_chroma_hash = base.dqt_chroma_hash;
      if (!d.dqt_status) {
        d.dqt_status =
          d.validate === "PASS" || d.exif_validate_passed ? "extracted" : base.dqt_status || "invalid";
      }
      if (d.makernote_present == null) {
        d.makernote_present =
          base.makernote_present != null ? base.makernote_present : d.validate === "PASS";
      }
      if (d.makernote_sample_key == null && base.makernote_sample_key != null) {
        d.makernote_sample_key = base.makernote_sample_key;
      }
      if (d.icc_valid == null) {
        d.icc_valid = base.icc_valid != null ? base.icc_valid : d.validate === "PASS";
      }
      if (d.exif_validate_passed == null) {
        d.exif_validate_passed =
          base.exif_validate_passed != null ? base.exif_validate_passed : d.validate === "PASS";
      }
      DROP_EXPOSURE.forEach((k) => {
        if (k in d) delete d[k];
      });
      if ("camera_model" in d && d.device_model) delete d.camera_model;
    });
  }

  const CREDIT_LEDGER_TYPES = {
    CONSUMED: 1,
    RELEASED: 1,
    CREDIT_ADJUST: 1,
    TOPUP: 1,
    RESERVED: 1,
    ADJUST: 1,
    REFUND: 1,
    CHARGE: 1,
  };

  function isCreditLedgerEntry(e) {
    if (!e) return false;
    if (CREDIT_LEDGER_TYPES[e.type]) return true;
    if (typeof e.amount === "number") return true;
    return false;
  }

  function pushSystemLog(entry) {
    const state = S().getState();
    ensureAdminShape(state);
    if (!Array.isArray(state.systemLogs)) state.systemLogs = [];
    const session = state.session || {};
    const e = entry || {};
    state.systemLogs.unshift({
      at: e.at || nowIso(),
      level: e.level || "INFO",
      actor: e.actor != null ? e.actor : session.email || "system",
      message: e.message || e.note || e.type || "系统事件",
      type: e.type || null,
    });
    if (state.systemLogs.length > 200) state.systemLogs.length = 200;
  }

  function updateSystemDictionary(key, value) {
    const state = S().getState();
    const session = state.session;
    if (session?.role !== "rp_admin" || !session.totpBound || !session.totpVerified) {
      return { ok: false, message: "仅已验证的管理员可维护字典" };
    }
    const row = state.systemDict.find((entry) => entry.key === key);
    if (!row) return { ok: false, message: "字典项不存在" };
    const config = global.V3PresetFormOptions;
    const field = Object.keys(config.dictionary).find((field) => config.dictionary[field].key === key);
    if (field) {
      const result = config.parseDictionary(field, value);
      if (!result.ok) return result;
      value = result.values.join(", ");
    }
    const previousValue = row.value;
    const previousLogs = state.systemLogs.slice();
    row.value = value;
    pushSystemLog({ type: "DICT_UPDATE", message: `更新字典 ${key}=${row.value}` });
    try {
      S().emit({ requireCurrent: true });
    } catch {
      row.value = previousValue;
      state.systemLogs = previousLogs;
      return { ok: false, message: "保存失败，请刷新后重试" };
    }
    return { ok: true };
  }

  function pushAdminLedger(entry) {
    const state = S().getState();
    ensureAdminShape(state);
    const session = state.session || {};
    const e = entry || {};
    if (!isCreditLedgerEntry(e)) {
      pushSystemLog({
        type: e.type,
        level: e.level || "INFO",
        actor: e.user || session.email || "system",
        message: e.note || e.message || e.type || "系统操作",
      });
      return;
    }
    state.adminLedger.unshift({
      id: uid("aled"),
      at: nowIso(),
      user: e.user != null ? e.user : session.email || "—",
      batchId: e.batchId != null ? e.batchId : null,
      taskId: e.taskId != null ? e.taskId : null,
      tier: e.tier != null ? e.tier : null,
      ...e,
    });
    if (state.adminLedger.length > 100) state.adminLedger.length = 100;
  }

  function recordTaskCreditLedger(meta) {
    const m = meta || {};
    pushAdminLedger({
      type: m.type || "CONSUMED",
      amount: m.amount,
      note: m.note || "",
      user: m.user,
      batchId: m.batchId || null,
      taskId: m.taskId || null,
      tier: m.tier || null,
    });
  }

  function findPreset(presetId) {
    const list = global.V3_CAMERA_PRESETS_405 || [];
    return list.find((x) => String(x.id) === String(presetId)) || null;
  }

  function sampleShortLabel(d) {
    const raw = String((d && d.name) || (d && d.id) || "")
      .replace(/\.[^.]+$/, "")
      .trim();
    if (!raw) return "sample";
    const parts = raw.split(/[\\/_-]+/).filter(Boolean);
    return parts[parts.length - 1] || raw.slice(-16);
  }

  function buildDeviceDisplayName(d) {
    const brand = String((d && d.device_brand) || "").trim();
    const model = String((d && (d.device_model_native || d.device_model)) || "").trim();
    const short = sampleShortLabel(d);
    return `${brand} ${model} · ${short}`.replace(/\s+/g, " ").trim();
  }

  /** 真机稳定展示名（列表 / 下拉 / 真机选择） */
  function deviceDisplayName(d) {
    if (!d) return "—";
    const n = String(d.displayName || "").trim();
    if (n) return n;
    return buildDeviceDisplayName(d);
  }

  /** 预设下拉主文案 = 预设库 name；撞名时缀短 id */
  function presetDisplayName(p, peers) {
    if (!p) return "—";
    const base = String(p.name || "").trim() || `#${p.id}`;
    if (!Array.isArray(peers) || peers.length < 2) return base;
    const same = peers.filter((x) => String(x.name || "").trim() === String(p.name || "").trim());
    if (same.length <= 1) return base;
    return `${base} · #${p.id}`;
  }

  function ensureDeviceDisplayName(d) {
    if (!d) return;
    if (!String(d.displayName || "").trim()) d.displayName = buildDeviceDisplayName(d);
  }

  function setDeviceDisplayName(deviceId, displayName) {
    const state = S().getState();
    const d = (state.deviceTemplates || []).find((x) => x.id === deviceId);
    if (!d) return { ok: false, message: "真机不存在" };
    const next = String(displayName || "").trim();
    if (!next) return { ok: false, message: "展示名必填" };
    const clash = (state.deviceTemplates || []).find(
      (x) => x.id !== deviceId && String(x.displayName || "").trim() === next
    );
    if (clash) return { ok: false, message: "展示名已存在，请换一个可区分的名称" };
    d.displayName = next;
    d.updatedAt = nowIso();
    S().emit();
    return { ok: true };
  }

  /** 比对键：真机 device_model 与预设 camera_model 完全一致（去首尾空白） */
  function deviceModelKey(device) {
    if (!device) return "";
    return String(device.device_model_native || device.device_model || "").trim();
  }

  function presetModelKey(preset) {
    if (!preset) return "";
    return String(preset.camera_model || "").trim();
  }

  /** 同型号精确匹配 */
  function presetMatchesDevice(preset, device) {
    if (!preset || !device) return false;
    const dm = deviceModelKey(device);
    const pm = presetModelKey(preset);
    if (!dm || !pm) return false;
    return dm === pm;
  }

  /** 默认预设：is_default / 名称含 default → 同型号列表首条 */
  function deviceDefaultCompanionId(d) {
    if (!d) return null;
    const list = listCompanionPresetsForDevice(d.id);
    if (!list.length) return null;
    const flagged = list.find(
      (p) =>
        p.is_default === 1 ||
        p.is_default === true ||
        /default/i.test(String(p.name || "")) ||
        /default/i.test(String(p.description || ""))
    );
    return (flagged || list[0]).id;
  }

  /** 工作台可选预设 = 预设库中与真机型号完全一致的全部条目 */
  function listCompanionPresetsForDevice(deviceId) {
    const state = S().getState();
    const d = (state.deviceTemplates || []).find((x) => x.id === deviceId);
    if (!d) return [];
    const key = deviceModelKey(d);
    if (!key) return [];
    const list = global.V3_CAMERA_PRESETS_405 || [];
    return list.filter((p) => {
      if (typeof isCameraPresetEnabled === "function" && !isCameraPresetEnabled(p.id)) return false;
      return presetModelKey(p) === key;
    });
  }

  /** @deprecated 同型号全量即可选；保留空实现兼容 */
  function listEligiblePresetsForDevice(deviceId) {
    return listCompanionPresetsForDevice(deviceId);
  }

  function isPublishedDevice(d) {
    return (
      !!d &&
      (d.status === "ACTIVE" || d.status === "PUBLISHED") &&
      (d.validate === "PASS" || d.exif_validate_passed === true)
    );
  }

  function listAllowedDevicesForRecipe(recipeId) {
    const state = S().getState();
    const r = (state.recipes || []).find((x) => x.id === recipeId);
    if (!r) return [];
    const ids = r.allowedDeviceIds || [];
    return (state.deviceTemplates || []).filter((d) => ids.includes(d.id) && isPublishedDevice(d));
  }

  function listAllowedDevicesForPlatform(platform) {
    const state = S().getState();
    const recipe =
      (state.recipes || []).find((r) => r.platform === platform && r.enabled !== false) ||
      (state.recipes || []).find((r) => r.platform === platform);
    if (!recipe) return [];
    return listAllowedDevicesForRecipe(recipe.id);
  }

  /** 规格允许真机多选（仅已发布）；可空 */
  function setRecipeAllowedDevices(recipeId, deviceIds) {
    const state = S().getState();
    const r = (state.recipes || []).find((x) => x.id === recipeId);
    if (!r) return { ok: false, message: "规格不存在" };
    const raw = Array.isArray(deviceIds) ? deviceIds : [];
    const uniq = [];
    raw.forEach((id) => {
      if (!uniq.includes(id)) uniq.push(id);
    });
    const devices = state.deviceTemplates || [];
    for (const id of uniq) {
      const d = devices.find((x) => x.id === id);
      if (!isPublishedDevice(d)) {
        return { ok: false, message: "仅可加入已发布且校验通过的真机指纹" };
      }
    }
    r.allowedDeviceIds = uniq;
    delete r.defaultDeviceId;
    delete r.companionPresetId;
    delete r.defaultPresetId;
    r.hotUpdatedAt = nowIso();
    pushSystemLog({
      type: "RECIPE_ALLOWED_DEVICES",
      message: `${r.platform} 允许真机 ${uniq.length ? uniq.join(",") : "（空）"}`,
    });
    S().emit();
    return { ok: true };
  }

  /** @deprecated 规格不再绑定唯一真机；转发为单元素允许列表 */
  function setRecipeDefaultDevice(recipeId, deviceId) {
    if (!deviceId) return setRecipeAllowedDevices(recipeId, []);
    return setRecipeAllowedDevices(recipeId, [deviceId]);
  }

  function setRecipeCompanionPreset() {
    return { ok: false, message: "配套预设请在真机指纹中配置；商家在工作台选择" };
  }

  function setRecipeDefaultPreset() {
    return { ok: false, message: "平台规格不绑定预设；请配置允许真机列表" };
  }

  function normalizeDeviceCompanions(d) {
    if (!Array.isArray(d.companionPresetIds)) d.companionPresetIds = [];
    d.companionPresetIds = d.companionPresetIds.filter((id) => !!findPreset(id));
    if (d.companionPresetId != null && d.defaultCompanionPresetId == null) {
      d.defaultCompanionPresetId = d.companionPresetId;
    }
    delete d.companionPresetId;
    if (
      d.defaultCompanionPresetId != null &&
      !d.companionPresetIds.map(String).includes(String(d.defaultCompanionPresetId))
    ) {
      d.defaultCompanionPresetId =
        d.companionPresetIds.length === 1 ? d.companionPresetIds[0] : null;
    }
    if (d.companionPresetIds.length === 1) {
      d.defaultCompanionPresetId = d.companionPresetIds[0];
    }
    if (!d.companionPresetIds.length) d.defaultCompanionPresetId = null;
  }

  function addDeviceCompanionPreset(deviceId, presetId) {
    const state = S().getState();
    const d = (state.deviceTemplates || []).find((x) => x.id === deviceId);
    if (!d) return { ok: false, message: "真机不存在" };
    const p = findPreset(presetId);
    if (!p) return { ok: false, message: "预设不存在" };
    if (typeof isCameraPresetEnabled === "function" && !isCameraPresetEnabled(p.id)) {
      return { ok: false, message: "预设已停用，不可加入" };
    }
    if (!presetMatchesDevice(p, d)) {
      return {
        ok: false,
        message: `配套须与真机同族：类型 ${d.device_type || "—"} / 品牌 ${d.device_brand || "—"}`,
      };
    }
    if (!Array.isArray(d.companionPresetIds)) d.companionPresetIds = [];
    if (d.companionPresetIds.map(String).includes(String(p.id))) {
      return { ok: false, message: "该预设已在配套列表中" };
    }
    d.companionPresetIds.push(p.id);
    if (d.companionPresetIds.length === 1 || d.defaultCompanionPresetId == null) {
      d.defaultCompanionPresetId = p.id;
    }
    normalizeDeviceCompanions(d);
    d.updatedAt = nowIso();
    pushSystemLog({
      type: "DEVICE_COMPANION_ADD",
      message: `${d.device_model || d.name} 加入配套 ${p.camera_model || p.name}`,
    });
    S().emit();
    return { ok: true };
  }

  function removeDeviceCompanionPreset(deviceId, presetId) {
    const state = S().getState();
    const d = (state.deviceTemplates || []).find((x) => x.id === deviceId);
    if (!d) return { ok: false, message: "真机不存在" };
    if (!Array.isArray(d.companionPresetIds)) d.companionPresetIds = [];
    const before = d.companionPresetIds.length;
    d.companionPresetIds = d.companionPresetIds.filter((id) => String(id) !== String(presetId));
    if (d.companionPresetIds.length === before) {
      return { ok: false, message: "该预设不在配套列表中" };
    }
    if (String(d.defaultCompanionPresetId) === String(presetId)) {
      d.defaultCompanionPresetId =
        d.companionPresetIds.length === 1
          ? d.companionPresetIds[0]
          : d.companionPresetIds[0] || null;
    }
    normalizeDeviceCompanions(d);
    d.updatedAt = nowIso();
    const needDefault = d.companionPresetIds.length > 1 && d.defaultCompanionPresetId == null;
    pushSystemLog({
      type: "DEVICE_COMPANION_REMOVE",
      message: `${d.device_model || d.name} 移除配套 #${presetId}`,
    });
    S().emit();
    return {
      ok: true,
      needDefault,
      message: needDefault ? "已移除默认配套，请指定新的默认项" : undefined,
    };
  }

  function setDeviceDefaultCompanionPreset(deviceId, presetId) {
    const state = S().getState();
    const d = (state.deviceTemplates || []).find((x) => x.id === deviceId);
    if (!d) return { ok: false, message: "真机不存在" };
    if (!Array.isArray(d.companionPresetIds)) d.companionPresetIds = [];
    if (!presetId) {
      if (d.companionPresetIds.length) {
        return { ok: false, message: "已有配套时须指定默认一套" };
      }
      d.defaultCompanionPresetId = null;
      normalizeDeviceCompanions(d);
      S().emit();
      return { ok: true };
    }
    if (!d.companionPresetIds.map(String).includes(String(presetId))) {
      return { ok: false, message: "请先将该预设加入配套列表" };
    }
    const p = findPreset(presetId);
    if (!p) return { ok: false, message: "预设不存在" };
    if (!presetMatchesDevice(p, d)) {
      return {
        ok: false,
        message: `配套须与真机同族：类型 ${d.device_type || "—"} / 品牌 ${d.device_brand || "—"}`,
      };
    }
    d.defaultCompanionPresetId = p.id;
    normalizeDeviceCompanions(d);
    d.updatedAt = nowIso();
    pushSystemLog({
      type: "DEVICE_COMPANION_DEFAULT",
      message: `${d.device_model || d.name} 默认配套 → ${p.camera_model || p.name}`,
    });
    S().emit();
    return { ok: true };
  }

  /** 列表设备型号锚定真机自身型号（与预设同型号匹配键一致） */
  function syncDeviceModelFromDefaultCompanion(d) {
    if (!d) return;
    if (!d.device_model_native) {
      d.device_model_native = d.device_model || (d.sample_exif && d.sample_exif.Model) || null;
    }
    if (d.device_model_native) d.device_model = d.device_model_native;
  }

  /** @deprecated 请用 add/setDefault；保留为设默认兼容 */
  function setDeviceCompanionPreset(deviceId, presetId) {
    if (!presetId) {
      const state = S().getState();
      const d = (state.deviceTemplates || []).find((x) => x.id === deviceId);
      if (!d) return { ok: false, message: "真机不存在" };
      d.companionPresetIds = [];
      d.defaultCompanionPresetId = null;
      normalizeDeviceCompanions(d);
      S().emit();
      return { ok: true };
    }
    const add = addDeviceCompanionPreset(deviceId, presetId);
    if (!add.ok) return add;
    return setDeviceDefaultCompanionPreset(deviceId, presetId);
  }

  function setPresetOwnerDevice() {
    return { ok: false, message: "预设库不绑定所属真机；请在真机详情中配置配套" };
  }

  function setCameraPresetEnabled(presetId, enabled) {
    const state = S().getState();
    if (!state.cameraPresetState) state.cameraPresetState = {};
    const prev = state.cameraPresetState[String(presetId)] || {};
    state.cameraPresetState[String(presetId)] = { ...prev, enabled: !!enabled };
    S().emit();
    return { ok: true };
  }

  function isCameraPresetEnabled(presetId) {
    const state = S().getState();
    const st = (state.cameraPresetState || {})[String(presetId)];
    if (!st) return true;
    return st.enabled !== false;
  }

  function pushAudit(entry) {
    const state = S().getState();
    if (!state.audit) state.audit = [];
    state.audit.unshift({ id: uid("aud"), at: nowIso(), ...entry });
    if (state.audit.length > 80) state.audit.length = 80;
  }

  function isStaff(role) {
    return role === "rp_admin" || role === "rp_order_support" || role === "rp_tech_support";
  }

  function needsTotp(session) {
    return session && isStaff(session.role);
  }

  function canAccess(routeKey, session) {
    if (!session) return { ok: false, code: "AUTH_REQUIRED" };
    const role = session.role;
    const isAdminArea =
      routeKey === "totp" ||
      routeKey === "admin" ||
      (routeKey && routeKey.startsWith("admin"));

    if (isAdminArea && role === "rp_merchant") {
      return { ok: false, code: "ERR_ROLE_FORBIDDEN", http: 403, message: "商家角色无权访问管理后台" };
    }

    if (isStaff(role) && routeKey !== "totp" && routeKey !== "login") {
      if (!session.totpBound) {
        return {
          ok: false,
          code: "ERR_ADMIN_2FA_REQUIRED",
          http: 403,
          message: "管理员未绑定二次验证，禁止进入管理写页",
        };
      }
      if (!session.totpVerified && isAdminArea) {
        return {
          ok: false,
          code: "ERR_ADMIN_2FA_REQUIRED",
          http: 403,
          message: "请先完成二次验证",
        };
      }
    }

    // 原型偏离 · 管理员授权：渠道与导入下线
    if (routeKey === "integrations") {
      return { ok: false, code: "ERR_ROUTE_REMOVED", http: 404, message: "渠道与导入已下线" };
    }

    const matrix = {
      home: ["rp_merchant", "rp_admin", "rp_order_support", "rp_tech_support"],
      studio: ["rp_merchant"],
      settings: ["rp_merchant"],
      batch: ["rp_merchant"],
      review: ["rp_merchant"],
      billing: ["rp_merchant"],
      library: ["rp_merchant"],
      tickets: ["rp_merchant"],
      developers: ["rp_merchant"],
      team: ["rp_merchant"],
      "admin/recipes": ["rp_admin"],
      "admin/orders": ["rp_admin", "rp_order_support"],
      "admin/appeals": ["rp_admin", "rp_order_support", "rp_tech_support"],
      "admin/system": ["rp_admin", "rp_order_support", "rp_tech_support"],
      totp: ["rp_admin", "rp_order_support", "rp_tech_support"],
    };

    if (matrix[routeKey] && !matrix[routeKey].includes(role)) {
      return { ok: false, code: "ERR_ROLE_FORBIDDEN", http: 403, message: "当前角色无此菜单权限" };
    }
    if (routeKey === "team" && role === "rp_merchant" && session.isOwner === false) {
      return {
        ok: false,
        code: "ERR_ROLE_FORBIDDEN",
        http: 403,
        message: "仅租户所有者可配置",
      };
    }
    return { ok: true };
  }

  /** 扁平菜单项列表（无分类标题）；仍按角色裁剪 */
  function navForRole(role, session) {
    if (role === "rp_merchant") {
      const items = [
        { route: "home", label: "首页" },
        { route: "studio", label: "工作台" },
        { route: "batch", label: "任务进度" },
        { route: "library", label: "产品图片" },
        { route: "tickets", label: "我的工单" },
        { route: "billing", label: "账户充值" },
        { route: "settings", label: "全局设置" },
      ];
      if (!session || session.isOwner !== false) {
        items.push({ route: "team", label: "子账号管理" });
      }
      items.push({ route: "developers", label: "API 与通知" });
      return items;
    }
    if (role === "rp_order_support") {
      return [
        { route: "home", label: "首页" },
        { route: "admin/orders", label: "订单管理" },
        { route: "admin/appeals", label: "工单管理" },
        { route: "admin/system", label: "系统管理" },
      ];
    }
    if (role === "rp_tech_support") {
      return [
        { route: "home", label: "首页" },
        { route: "admin/appeals", label: "工单管理" },
        { route: "admin/system", label: "系统管理" },
      ];
    }
    return [
      { route: "home", label: "首页" },
      { route: "admin/recipes", label: "指纹库管理" },
      { route: "admin/orders", label: "订单管理" },
      { route: "admin/appeals", label: "工单管理" },
      { route: "admin/system", label: "系统管理" },
    ];
  }

  function login(email, password) {
    const e = (email || "").trim();
    const p = password || "";
    if (!e || !p) return { ok: false, code: "VALIDATION_ERROR", message: "请输入账号和密码" };
    const acc = DEMO_ACCOUNTS.find((a) => a.email === e && a.password === p);
    if (!acc) return { ok: false, code: "AUTH_FAILED", message: "账号或密码错误" };
    const state = S().getState();
    ensureAdminShape(state);
    state.session = {
      email: acc.email,
      displayName: acc.displayName,
      tenantName: acc.tenantName,
      role: acc.role,
      totpBound: !!acc.totpBound,
      totpVerified: false,
      memberId: acc.memberId || null,
      isOwner: acc.isOwner !== false && !acc.memberId,
      loggedInAt: nowIso(),
    };
    S().emit();
    return {
      ok: true,
      role: acc.role,
      needsTotp: needsTotp(state.session) && acc.totpBound,
      totpBound: acc.totpBound,
      home: ROLE_HOME[acc.role],
    };
  }

  function verifyTotp(code) {
    const state = S().getState();
    const session = state.session;
    if (!session) return { ok: false, code: "AUTH_REQUIRED", message: "未登录" };
    if (!session.totpBound) {
      return { ok: false, code: "ERR_ADMIN_2FA_REQUIRED", message: "账号未绑定二次验证" };
    }
    if (String(code || "").trim() !== DEMO_TOTP) {
      return { ok: false, code: "TOTP_INVALID", message: "验证码错误" };
    }
    session.totpVerified = true;
    pushAudit({ type: "TOTP_OK", role: session.role, email: session.email });
    S().emit();
    return { ok: true, home: ROLE_HOME[session.role] };
  }

  function logout() {
    const state = S().getState();
    state.session = null;
    S().emit();
  }

  const originalReset = S().resetDemoData;
  function resetDemoData() {
    originalReset();
    const state = S().getState();
    const session = state.session;
    Object.assign(state, seedAdmin());
    state.session = session;
    if (session && isStaff(session.role)) {
      session.totpVerified = false;
    }
    ensureAdminShape(state);
    S().emit();
  }

  function isTenantFrozenStatus(status) {
    return status === "FROZEN" || status === "SUSPENDED";
  }

  function findTenantForSession(state) {
    const session = state.session;
    if (!session) return null;
    const tenants = state.tenants || [];
    if (session.email) {
      const byMember = tenants.find(
        (t) =>
          t.ownerEmail === session.email ||
          (t.members || []).some((m) => m.email === session.email)
      );
      if (byMember) return byMember;
    }
    if (session.tenantName) {
      return tenants.find((t) => t.name === session.tenantName) || null;
    }
    return null;
  }

  function assertTenantNotFrozen() {
    const state = S().getState();
    ensureAdminShape(state);
    const tenant = findTenantForSession(state);
    if (tenant && isTenantFrozenStatus(tenant.status)) {
      return {
        ok: false,
        code: "ERR_TENANT_FROZEN",
        http: 403,
        message: "租户已冻结，无法新建任务。请联系平台管理员解冻",
      };
    }
    return { ok: true, tenant };
  }

  function assertRpAdminWrite() {
    const session = S().getState().session;
    if (!session) return { ok: false, code: "AUTH_REQUIRED", message: "未登录" };
    if (session.role !== "rp_admin") {
      return { ok: false, code: "ERR_ROLE_FORBIDDEN", http: 403, message: "仅平台管理员可操作" };
    }
    return { ok: true, session };
  }

  function freezeTenant(tenantId) {
    const gate = assertRpAdminWrite();
    if (!gate.ok) return gate;
    const state = S().getState();
    ensureAdminShape(state);
    const t = (state.tenants || []).find((x) => x.id === tenantId);
    if (!t) return { ok: false, message: "租户不存在" };
    if (isTenantFrozenStatus(t.status)) {
      return { ok: true, message: "该租户已是冻结状态" };
    }
    t.status = "FROZEN";
    t.frozenAt = nowIso();
    t.frozenBy = gate.session.email;
    pushAdminLedger({ type: "TENANT_FREEZE", note: `冻结租户 ${t.name}` });
    (state.systemLogs || []).unshift({
      at: nowIso(),
      level: "WARN",
      actor: gate.session.email,
      message: `冻结租户「${t.name}」· 该租户不可新建任务`,
    });
    S().emit();
    return { ok: true, message: "已冻结" };
  }

  function unfreezeTenant(tenantId) {
    const gate = assertRpAdminWrite();
    if (!gate.ok) return gate;
    const state = S().getState();
    ensureAdminShape(state);
    const t = (state.tenants || []).find((x) => x.id === tenantId);
    if (!t) return { ok: false, message: "租户不存在" };
    if (!isTenantFrozenStatus(t.status)) {
      return { ok: true, message: "该租户已是正常状态" };
    }
    t.status = "ACTIVE";
    t.unfrozenAt = nowIso();
    t.unfrozenBy = gate.session.email;
    pushAdminLedger({ type: "TENANT_UNFREEZE", note: `解冻租户 ${t.name}` });
    (state.systemLogs || []).unshift({
      at: nowIso(),
      level: "INFO",
      actor: gate.session.email,
      message: `解冻租户「${t.name}」· 已恢复正常`,
    });
    S().emit();
    return { ok: true, message: "已解冻" };
  }

  // —— Team PG-V3-007 / FR-028：仅租户所有者 ——
  function assertTenantOwnerWrite() {
    const session = S().getState().session;
    if (!session) return { ok: false, code: "AUTH_REQUIRED", message: "未登录" };
    if (session.role === "rp_merchant" && session.isOwner !== false) return { ok: true, session };
    return {
      ok: false,
      code: "ERR_ROLE_FORBIDDEN",
      http: 403,
      message: session.role === "rp_merchant" ? "仅租户所有者可配置" : "当前角色无权管理子账号",
    };
  }

  function updateTeamMember(id, patch) {
    const gate = assertTenantOwnerWrite();
    if (!gate.ok) return gate;
    const state = S().getState();
    ensureAdminShape(state);
    const m = state.teamMembers.find((x) => x.id === id);
    if (!m) return { ok: false, message: "成员不存在" };
    const next = { ...patch };
    if (next.status === "DISABLED") {
      // keep engines/limit; disable blocks submit
    } else if (next.status == null && m.status === "DISABLED") {
      // leave disabled unless explicitly re-enabled
    } else if (next.dailyLimit != null || next.engines) {
      const used = m.usedToday || 0;
      const limit = next.dailyLimit != null ? next.dailyLimit : m.dailyLimit;
      if (m.status !== "DISABLED") {
        next.status = limit > 0 && used >= limit ? "QUOTA_HIT" : "ACTIVE";
      }
    }
    Object.assign(m, next);
    pushAdminLedger({ type: "TEAM_UPDATE", memberId: id, note: "更新子账号策略" });
    S().emit();
    return { ok: true };
  }

  function setTeamMemberDisabled(id, disabled) {
    const gate = assertTenantOwnerWrite();
    if (!gate.ok) return gate;
    const state = S().getState();
    ensureAdminShape(state);
    const m = state.teamMembers.find((x) => x.id === id);
    if (!m) return { ok: false, message: "成员不存在" };
    if (disabled) {
      m.status = "DISABLED";
    } else {
      const used = m.usedToday || 0;
      m.status = m.dailyLimit > 0 && used >= m.dailyLimit ? "QUOTA_HIT" : "ACTIVE";
    }
    pushAdminLedger({
      type: "TEAM_UPDATE",
      memberId: id,
      note: disabled ? "禁用子账号" : "启用子账号",
    });
    S().emit();
    return { ok: true, status: m.status };
  }

  function createTeamMember({ name, email, engines, dailyLimit } = {}) {
    const gate = assertTenantOwnerWrite();
    if (!gate.ok) return gate;
    const state = S().getState();
    ensureAdminShape(state);
    const e = String(email || "").trim();
    const n = String(name || "").trim() || e.split("@")[0] || "新成员";
    if (!e) return { ok: false, code: "VALIDATION_ERROR", message: "请填写邮箱" };
    if (state.teamMembers.some((m) => m.email === e)) {
      return { ok: false, code: "EMAIL_TAKEN", message: "该邮箱已存在" };
    }
    const id = uid("tm");
    const member = {
      id,
      name: n,
      email: e,
      engines: Array.isArray(engines) && engines.length ? engines : ["standard"],
      dailyLimit: dailyLimit != null ? Number(dailyLimit) || 0 : 100,
      usedToday: 0,
      status: "ACTIVE",
    };
    state.teamMembers.push(member);
    pushAdminLedger({ type: "TEAM_UPDATE", memberId: id, note: `创建子账号 ${e}` });
    S().emit();
    return { ok: true, member };
  }

  // —— Recipes PG-010 ——
  function validateDevice(id) {
    const state = S().getState();
    const d = state.deviceTemplates.find((x) => x.id === id);
    if (!d) return { ok: false, message: "样张不存在" };
    if (d.validate === "FAIL" || d.exif_validate_passed === false) {
      return { ok: false, message: d.failReason || "校验失败，禁止发布" };
    }
    d.validate = "PASS";
    d.exif_validate_passed = true;
    if (!d.dqt_status || d.dqt_status === "invalid") d.dqt_status = "extracted";
    if (d.makernote_present == null) d.makernote_present = true;
    if (d.icc_valid == null) d.icc_valid = true;
    d.updatedAt = nowIso();
    pushAdminLedger({ type: "DEVICE_VALIDATE", deviceId: id, note: "样张重新检测通过" });
    S().emit();
    return { ok: true };
  }

  function publishDevice(id) {
    const state = S().getState();
    const d = state.deviceTemplates.find((x) => x.id === id);
    if (!d) return { ok: false, message: "样张不存在" };
    if (d.validate !== "PASS" && d.exif_validate_passed !== true) {
      return { ok: false, code: "VALIDATE_REQUIRED", message: "校验未通过，请先重新检测" };
    }
    if (d.status === "ACTIVE" || d.status === "PUBLISHED") {
      return { ok: true, message: "已是发布状态" };
    }
    d.status = "ACTIVE";
    d.updatedAt = nowIso();
    pushAdminLedger({ type: "DEVICE_PUBLISH", deviceId: id, note: "样张已发布" });
    S().emit();
    return { ok: true, message: "已发布" };
  }

  function unpublishDevice(id) {
    const state = S().getState();
    const d = state.deviceTemplates.find((x) => x.id === id);
    if (!d) return { ok: false, message: "样张不存在" };
    if (d.status !== "ACTIVE" && d.status !== "PUBLISHED") {
      return { ok: false, message: "当前未发布" };
    }
    d.status = "DEPRECATED";
    d.updatedAt = nowIso();
    (state.recipes || []).forEach((r) => {
      if (Array.isArray(r.allowedDeviceIds)) {
        r.allowedDeviceIds = r.allowedDeviceIds.filter((x) => x !== id);
      }
      if (r.defaultDeviceId === id) delete r.defaultDeviceId;
    });
    pushAdminLedger({ type: "DEVICE_UNPUBLISH", deviceId: id, note: "样张已下线" });
    S().emit();
    return { ok: true, message: "已下线" };
  }

  function toggleRecipe(id, enabled) {
    const state = S().getState();
    const r = state.recipes.find((x) => x.id === id);
    if (!r) return { ok: false, message: "平台规格不存在" };
    if (enabled && !S().parseOutputSize(r.targetSize)) {
      return { ok: false, code: "OUTPUT_SPEC_INVALID", message: "目标尺寸无效，请修正规格后再启用" };
    }
    r.enabled = !!enabled;
    r.hotUpdatedAt = nowIso();
    pushAdminLedger({
      type: "RECIPE_HOT_UPDATE",
      recipeId: id,
      note: r.enabled ? "规格已启用" : "规格已停用",
    });
    S().emit();
    return { ok: true, hotUpdatedAt: r.hotUpdatedAt };
  }

  function recipeDefaultsForPlatform(p) {
    const map = {
      amazon: {
        pureWhiteBg: true,
        targetSize: "2000×2000",
        maxFileSizeMb: 10,
        subjectRatio: "主体占比 ≥ 85%",
        constraints: "背景须为纯白 RGB(255,255,255)",
      },
      temu: {
        pureWhiteBg: true,
        targetSize: "1200×1200",
        maxFileSizeMb: 5,
        subjectRatio: "主体居中",
        constraints: "净白底；体积严格控制",
      },
      tiktok: {
        pureWhiteBg: false,
        targetSize: "1200×1200",
        maxFileSizeMb: 8,
        subjectRatio: "主体清晰可见",
        constraints: "自然光手持实拍风格",
      },
      shopify: {
        pureWhiteBg: false,
        targetSize: "2048×2048",
        maxFileSizeMb: 12,
        subjectRatio: "商品占比约 70%–90%",
        constraints: "棚拍光比可控",
      },
    };
    return (
      map[p] || {
        pureWhiteBg: false,
        targetSize: "1200×1200",
        maxFileSizeMb: 10,
        subjectRatio: "—",
        constraints: "—",
      }
    );
  }

  function addRecipe(input = {}) {
    const state = S().getState();
    const p = String(input.platform || "").trim().toLowerCase() || "custom";
    const n = String(input.name || "").trim() || `${p} 新规格`;
    const defaults = recipeDefaultsForPlatform(p);
    const targetSize = String(input.targetSize ?? defaults.targetSize).trim();
    if (!S().parseOutputSize(targetSize)) {
      return { ok: false, code: "OUTPUT_SPEC_INVALID", message: "目标尺寸须填写为宽×高，且宽高均为正整数（例如 2000×2000）" };
    }
    ensureAdminShape(state);
    const id = uid("rcp");
    const enabled = input.enabled === true || input.enabled === "true" || input.enabled === 1;
    const allowed = Array.isArray(input.allowedDeviceIds)
      ? input.allowedDeviceIds.map(String)
      : [];
    const row = {
      id,
      platform: p,
      name: n,
      enabled,
      hotUpdatedAt: enabled ? nowIso() : null,
      allowedDeviceIds: allowed,
      pureWhiteBg:
        input.pureWhiteBg === true ||
        input.pureWhiteBg === "true" ||
        input.pureWhiteBg === "1" ||
        input.pureWhiteBg === "yes"
          ? true
          : input.pureWhiteBg === false ||
              input.pureWhiteBg === "false" ||
              input.pureWhiteBg === "0" ||
              input.pureWhiteBg === "no"
            ? false
            : !!defaults.pureWhiteBg,
      targetSize,
      maxFileSizeMb:
        input.maxFileSizeMb != null && input.maxFileSizeMb !== ""
          ? Number(input.maxFileSizeMb)
          : defaults.maxFileSizeMb,
      subjectRatio: String(input.subjectRatio != null ? input.subjectRatio : defaults.subjectRatio || "").trim() || defaults.subjectRatio,
      constraints: String(input.constraints != null ? input.constraints : defaults.constraints || "").trim() || defaults.constraints,
    };
    state.recipes.unshift(row);
    pushAdminLedger({ type: "RECIPE_CREATE", recipeId: id, note: `新增平台规格 ${n}` });
    S().emit();
    return { ok: true, recipe: row };
  }

  function validatePresetParameters({ iso, white_balance }) {
    const config = global.V3PresetFormOptions;
    if (iso != null && iso !== "" && !config.isValidIso(iso)) {
      return config.ISO_RULE_MESSAGE;
    }
    if (config && iso != null && iso !== "" && !config.dictionaryValues("iso").includes(String(Number(iso)))) {
      return "请选择字典中的 ISO";
    }
    if (config && white_balance && !config.dictionaryValues("white_balance").includes(white_balance)) {
      return "请选择字典中的白平衡";
    }
    return null;
  }

  function savePreset(row, index) {
    const state = S().getState();
    const list = global.V3_CAMERA_PRESETS_405;
    const session = state.session;
    if (session?.role !== "rp_admin" || !session.totpBound || !session.totpVerified) {
      return { ok: false, message: "仅已验证的管理员可维护配套预设" };
    }
    const key = String(row.id);
    const previous = state.cameraPresetState[key];
    const previousRow = list[index];
    const previousLogs = state.systemLogs.slice();
    if (index < 0) list.unshift(row);
    else list[index] = row;
    state.cameraPresetState[key] = { enabled: true, ...previous, preset: row };
    pushSystemLog({ type: index < 0 ? "PRESET_CREATE" : "PRESET_UPDATE", message: `${index < 0 ? "新增" : "编辑"}配套预设 ${row.name}` });
    try {
      S().emit({ requireCurrent: true });
    } catch {
      if (index < 0) list.shift();
      else list[index] = previousRow;
      if (previous) state.cameraPresetState[key] = previous;
      else delete state.cameraPresetState[key];
      state.systemLogs = previousLogs;
      return { ok: false, message: "保存失败，请刷新后重试" };
    }
    return { ok: true, preset: row };
  }

  function updatePreset(id, input = {}) {
    const list = global.V3_CAMERA_PRESETS_405;
    const index = list?.findIndex((preset) => String(preset.id) === String(id)) ?? -1;
    if (index < 0) return { ok: false, message: "预设不存在" };
    const row = { ...list[index] };
    const name = String(input.name ?? row.name ?? "").trim();
    if (!name) return { ok: false, message: "请填写预设名称" };
    const error = validatePresetParameters(input);
    if (error) return { ok: false, message: error };
    row.name = name;
    if (input.description != null) row.description = input.description;
    if (input.iso != null && input.iso !== "") row.iso = Number(input.iso);
    if (input.white_balance) row.white_balance = input.white_balance;
    return savePreset(row, index);
  }

  /** 新增配套预设 */
  function addPreset(input = {}) {
    const state = S().getState();
    ensureAdminShape(state);
    const list = global.V3_CAMERA_PRESETS_405;
    if (!Array.isArray(list)) return { ok: false, message: "预设库未加载" };

    const name = String(input.name || "").trim();
    const category = String(input.category || "").trim();
    const camera_make = String(input.camera_make || "").trim();
    const camera_model = String(input.camera_model || "").trim();
    const iso = input.iso != null && input.iso !== "" ? input.iso : "";
    const shutter_speed = String(input.shutter_speed || "").trim();
    const aperture = input.aperture != null && input.aperture !== "" ? input.aperture : "";
    const focal_length = input.focal_length != null && input.focal_length !== "" ? input.focal_length : "";
    const gps_mode = String(input.gps_mode || "").trim() || "none";

    if (!name) return { ok: false, message: "请填写预设名称" };
    if (!category) return { ok: false, message: "请选择设备类别" };
    if (!camera_make) return { ok: false, message: "请填写品牌" };
    if (!camera_model) return { ok: false, message: "请填写型号" };
    if (iso === "") return { ok: false, message: "请填写 ISO" };
    const parameterError = validatePresetParameters(input);
    if (parameterError) return { ok: false, message: parameterError };
    if (!shutter_speed) return { ok: false, message: "请填写快门" };
    if (aperture === "") return { ok: false, message: "请填写光圈" };
    if (focal_length === "") return { ok: false, message: "请填写焦距" };
    if (!gps_mode) return { ok: false, message: "请选择 GPS 模式" };

    let gps_latitude = input.gps_latitude;
    let gps_longitude = input.gps_longitude;
    let gps_altitude = input.gps_altitude;
    if (gps_mode === "fixed") {
      if (gps_latitude === "" || gps_latitude == null) return { ok: false, message: "固定坐标须填写纬度" };
      if (gps_longitude === "" || gps_longitude == null) return { ok: false, message: "固定坐标须填写经度" };
      if (gps_altitude === "" || gps_altitude == null) return { ok: false, message: "固定坐标须填写海拔" };
      gps_latitude = Number(gps_latitude);
      gps_longitude = Number(gps_longitude);
      gps_altitude = Number(gps_altitude);
      if (Number.isNaN(gps_latitude) || Number.isNaN(gps_longitude) || Number.isNaN(gps_altitude)) {
        return { ok: false, message: "经纬高须为有效数字" };
      }
    } else {
      gps_latitude = null;
      gps_longitude = null;
      gps_altitude = null;
    }

    const maxId = list.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
    const id = maxId + 1;
    const numOrNull = (v) => {
      if (v == null || v === "") return null;
      const n = Number(v);
      return Number.isNaN(n) ? v : n;
    };

    const row = {
      ambient_light: input.ambient_light || null,
      aperture: numOrNull(aperture),
      burst_sequence: input.burst_sequence != null && input.burst_sequence !== "" ? input.burst_sequence : null,
      camera_make,
      camera_model,
      category,
      color_depth: numOrNull(input.color_depth),
      color_mode: input.color_mode || null,
      color_space: input.color_space || null,
      color_temperature: numOrNull(input.color_temperature),
      compression_ratio: numOrNull(input.compression_ratio),
      description: input.description || "",
      ev_value: numOrNull(input.ev_value),
      exposure_compensation:
        input.exposure_compensation != null && input.exposure_compensation !== ""
          ? input.exposure_compensation
          : null,
      exposure_mode: input.exposure_mode || null,
      file_number: input.file_number != null && input.file_number !== "" ? input.file_number : null,
      flash_mode: input.flash_mode || null,
      focal_length: numOrNull(focal_length),
      focal_length_equiv: numOrNull(input.focal_length_equiv),
      focal_plane_res_unit: numOrNull(input.focal_plane_res_unit),
      focal_plane_x_res: numOrNull(input.focal_plane_x_res),
      focal_plane_y_res: numOrNull(input.focal_plane_y_res),
      focus_distance: input.focus_distance != null && input.focus_distance !== "" ? input.focus_distance : null,
      gps_mode,
      gps_latitude,
      gps_longitude,
      gps_altitude,
      id,
      image_description: input.image_description || null,
      image_format: input.image_format || null,
      image_height: numOrNull(input.image_height),
      image_orientation: input.image_orientation || null,
      image_width: numOrNull(input.image_width),
      is_default: 0,
      is_public: input.is_public === true || input.is_public === "true" || input.is_public === "1" ? 1 : 0,
      iso: numOrNull(iso),
      iso_range: input.iso_range || null,
      keywords: input.keywords || null,
      lens_make: input.lens_make || null,
      lens_max_aperture: numOrNull(input.lens_max_aperture),
      lens_model: input.lens_model || null,
      maker_note_template: input.maker_note_template || null,
      metering_mode: input.metering_mode || null,
      name,
      noise_reduction: numOrNull(input.noise_reduction),
      pixel_density: numOrNull(input.pixel_density) != null ? numOrNull(input.pixel_density) : 72,
      raw_version: input.raw_version != null && input.raw_version !== "" ? input.raw_version : null,
      scene_mode: input.scene_mode || null,
      scene_type: input.scene_type || null,
      sensor_size: input.sensor_size || null,
      sensor_type: input.sensor_type || null,
      sharpening: numOrNull(input.sharpening),
      shutter_speed,
      shutter_type: input.shutter_type || null,
      software: input.software || null,
      stabilization: input.stabilization || null,
      white_balance: input.white_balance || null,
      author: input.author || null,
      copyright: input.copyright || null,
    };

    return savePreset(row, -1);
  }

  // —— Monitor PG-011 ——
  function setEgress(which) {
    const state = S().getState();
    state.monitor.egress.active = which === "backup" ? "backup" : "primary";
    pushAdminLedger({
      type: "EGRESS_SWITCH",
      note: state.monitor.egress.active === "backup" ? "切换至备出口" : "切换至主出口",
    });
    pushAudit({ type: "EGRESS_SWITCH", active: state.monitor.egress.active });
    S().emit();
    return { ok: true };
  }

  function injectMonitorAlert() {
    const state = S().getState();
    state.monitor.alerts.unshift({
      id: uid("al"),
      at: nowIso(),
      level: "WARN",
      message: "外部 API 429 升高 / CPU 队列积压",
    });
    state.monitor.rate429 = 0.08;
    state.monitor.queues.q_isp_cpu.depth = 42;
    state.monitor.queues.q_isp_cpu.status = "BACKLOG";
    S().emit();
    return { ok: true };
  }

  function injectMarginTrip() {
    const state = S().getState();
    state.monitor.margin = 0.61;
    state.monitor.alerts.unshift({
      id: uid("al"),
      at: nowIso(),
      level: "CRIT",
      message: "贡献毛利低于 69% 阈值，已触发熔断告警",
    });
    S().emit();
    return { ok: true };
  }

  function clearMonitorAlert() {
    const state = S().getState();
    state.monitor.alerts = [];
    state.monitor.rate429 = 0.002;
    state.monitor.margin = 0.74;
    state.monitor.queues.q_isp_cpu.depth = 3;
    state.monitor.queues.q_isp_cpu.status = "OK";
    S().emit();
    return { ok: true };
  }

  // —— Orders PG-012 ——
  function reviewVoucher(orderId, decision) {
    const state = S().getState();
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: "订单不存在" };
    o.voucher = decision === "approve" ? "APPROVED" : "REJECTED";
    if (decision === "approve" && o.status === "SANDBOX_PENDING") o.status = "SANDBOX_PAID";
    pushAdminLedger({ type: "VOUCHER_REVIEW", orderId, note: o.voucher });
    S().emit();
    return { ok: true };
  }

  function reviewInvoice(orderId, decision) {
    const state = S().getState();
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: "订单不存在" };
    o.invoice = decision === "approve" ? "ISSUED" : "REJECTED";
    pushAdminLedger({ type: "INVOICE_REVIEW", orderId, note: o.invoice });
    S().emit();
    return { ok: true };
  }

  function adjustOrderCredits(orderId, amount, reason) {
    const state = S().getState();
    const o = state.orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: "订单不存在" };
    const n = Number(amount) || 0;
    const session = state.session || {};
    // 提交即生效：直接调整弹性桶
    state.credits = state.credits || {};
    state.credits.elastic_permanent = (state.credits.elastic_permanent || 0) + n;
    pushAdminLedger({
      type: "CREDIT_ADJUST",
      orderId,
      amount: n,
      user: session.email || "—",
      batchId: null,
      taskId: null,
      tier: null,
      note: reason || "人工调整积分",
    });
    if (typeof S().pushLedger === "function") {
      S().pushLedger({
        type: "ADJUST",
        amount: n,
        note: reason || "客服调整积分",
      });
    }
    pushAudit({
      type: "CREDIT_ADJUST",
      action: "CREDIT_ADJUST",
      orderId,
      amount: n,
      note: reason || "人工调整积分",
    });
    S().emit();
    return { ok: true, applied: true };
  }

  // Ticket workflow is provided by store-tickets.js after the base store loads.

  // —— Security PG-014 ——
  function toggleSecurityItem(id, done) {
    const state = S().getState();
    const item = state.securityChecklist.find((x) => x.id === id);
    if (!item) return { ok: false, message: "清单项不存在" };
    item.done = !!done;
    pushAudit({ type: "R6_CHECKLIST", itemId: id, done: item.done });
    pushAdminLedger({
      type: "R6_CHECKLIST",
      note: `${item.label} · ${item.done ? "已完成" : "未完成"}`,
    });
    S().emit();
    return { ok: true };
  }

  // bootstrap seed on existing state
  ensureAdminShape(S().getState());
  S().emit();

  Object.assign(S(), {
    DEMO_ACCOUNTS,
    DEMO_TOTP,
    ROLE_HOME,
    login,
    logout,
    resetDemoData,
    verifyTotp,
    needsTotp,
    canAccess,
    navForRole,
    isStaff,
    ensureAdminShape,
    updateTeamMember,
    setTeamMemberDisabled,
    createTeamMember,
    validateDevice,
    publishDevice,
    unpublishDevice,
    toggleRecipe,
    addRecipe,
    addPreset,
    updatePreset,
    validatePresetParameters,
    recipeDefaultsForPlatform,
    setEgress,
    injectMonitorAlert,
    injectMarginTrip,
    clearMonitorAlert,
    reviewVoucher,
    reviewInvoice,
    adjustOrderCredits,
    toggleSecurityItem,
    pushAdminLedger,
    recordTaskCreditLedger,
    setRecipeDefaultDevice,
    setRecipeAllowedDevices,
    listAllowedDevicesForRecipe,
    listAllowedDevicesForPlatform,
    setRecipeDefaultPreset,
    setRecipeCompanionPreset,
    setDeviceCompanionPreset,
    addDeviceCompanionPreset,
    removeDeviceCompanionPreset,
    setDeviceDefaultCompanionPreset,
    deviceDefaultCompanionId,
    setPresetOwnerDevice,
    presetMatchesDevice,
    listCompanionPresetsForDevice,
    listEligiblePresetsForDevice,
    findPreset,
    deviceDisplayName,
    presetDisplayName,
    ensureDeviceDisplayName,
    setDeviceDisplayName,
    buildDeviceDisplayName,
    isPublishedDevice,
    setCameraPresetEnabled,
    isCameraPresetEnabled,
    isTenantFrozenStatus,
    findTenantForSession,
    assertTenantNotFrozen,
    freezeTenant,
    unfreezeTenant,
    pushSystemLog,
    updateSystemDictionary,
    isCreditLedgerEntry,
    CREDIT_LEDGER_TYPES,
  });
})(window);
