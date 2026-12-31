export const translations = {
  // =====================================
  // ENGLISH
  // =====================================
  en: {
    farmMap: {
      title: "Farm map", all: "All areas", titleCount: "located", unlocated: "No coordinates",
      search: "Search by name, code or address", retry: "Retry", refresh: "Refresh",
      locate: "Locate", locating: "Finding coordinates…", manual: "Pin placed manually",
      saved: "Saved location", ok: "Address match", notFound: "No matching address. Click the map to place a pin.",
      unavailable: "Location service unavailable. Retry or place a pin on the map.",
      unconfigured: "Location service is not configured.", tileError: "Could not load the map. Check the connection and Maptiles key.",
      map: "Map", satellite: "Satellite", fit: "Show all pins", edit: "Edit area", add: "Set location",
      help: "Drag the pin or click the map to adjust the location.", reset: "Look up again", pin: "Area location",
      alert: "Alert", watch: "Watch", normal: "Normal", closed: "Inactive", noAddress: "No address",
      rows: "Rows", boxes: "Boxes", crabs: "Crabs", size: "Floor area",
      error: "Could not load areas.", noResult: "No matching areas", empty: "No areas assigned yet.",
      noPins: "No locations yet. Select an area to set its location.", same: "areas here", view3D: "3D view",
      position: "Location", pick: "Place pin", goTo: "Manage areas",
    },
    simulation: {
      orbit: "Drag to rotate · Scroll or pinch to zoom",
      top: "Top view",
      zoomIn: "Zoom in",
      zoomOut: "Zoom out",
      fullscreen: "Full screen",
      exitFullscreen: "Exit full screen",
      reset: "Reset view",
      retry: "Retry",
      loadError: "Unable to load the 3D simulation.",
      webglError: "Unable to display the room. Check WebGL 2 support in your browser.",
    },
    nav: {
      dashboard: "Dashboard",
      monitoring: "Monitoring",
      analytics: "Production analytics",
      farmManagement: "Farm Management",
      farmMap: "Farm map",
      simulation: "3D Simulation",
      settings: "Settings",
      mainMenu: "MAIN MENU",
      farmGroupOverview: "OVERVIEW",
      farmGroupMonitoring: "MONITORING & ANALYSIS",
      farmGroupOperations: "FARM OPERATIONS",
      farmGroupAlerts: "ALERTS & REPORTS",
      farmGroupPreferences: "PREFERENCES",
      farmAdminRole: "Farm Administrator",
      adminPortal: "ADMIN PORTAL",
      platform: "CrabSense Platform",
      mainNavigation: "Main navigation",
      openNavigation: "Open navigation",
      closeNavigation: "Close navigation",
      expandSidebar: "Expand sidebar",
      collapseSidebar: "Collapse sidebar",
      farmWorkspace: "Farm workspace",
      workspaceDescription: "Monitoring and farm operations",
      systemMenu: "PREFERENCES",
      systemAdministration: "System administration",
      systemOverview: "System Overview",
      systemOverviewGroup: "OVERVIEW",
      systemDevicesGroup: "DEVICES & MONITORING",
      systemAiGroup: "AI & RECORDING",
      systemDataGroup: "DATA & STORAGE",
      systemOperationsGroup: "SECURITY & OPERATIONS",
      manageCameras: "Camera Management",
      manageSensors: "Sensor Management",
      manageControllers: "Controller Management",
      rasEquipment: "RAS equipment catalog",
      rasController: "RAS controller",
      manageKiosks: "Kiosk Management",
      // 2026-11-30 00:25 (+07): mục khung ray camera.
      railManagement: "Camera Rail",
      // 2026-12-01 00:29 (+07): trang này nay gồm cả thiết lập và điều khiển khung.
      railSetup: "Camera Rail",
      frozenCabinets: "Freezer Management",
      deviceMonitoring: "Device Monitoring",
      waterBenchTechnical: "WaterBench Diagnostics",
      aiManager: "AI Service Manager",
      aiTraining: "AI Training Photos",
      aiSetup: "Molting AI Setup",
      recordingSchedule: "Recording Schedule",
      storageManagement: "Storage Management",
      backupRecovery: "Backup & Recovery",
      systemUsers: "User Management",
      systemSecurity: "System Security",
      deviceManagement: "Device Management",
      cameraRecording: "Camera & Recording",
      aiServices: "AI Services",
      storageBackup: "Storage & Backup",
      securityAccess: "Security & Access",
      systemLogs: "System Logs",
      deviceAi: "DEVICE & AI",
      infrastructure: "INFRASTRUCTURE",
      securityGroup: "SECURITY",
      systemWorkspace: "System infrastructure",
      systemWorkspaceDescription:
        "Cameras, sensors, controllers, and AI services. Configure the recording schedule and monitor device status. Manage storage, backup, and system security.",
      systemRole: "System Administrator",
      employeeManagement: "Employee Management",
      rasManagement: "RAS Management",
      waterBench: "Water analysis",
      moltingAiHistory: "Molting AI history",
      alertManagement: "Alert Management",
      environmentalThresholds: "Environmental Thresholds",
      operationalReports: "Operational Reports",
    },

    common: {
      save: "Save Settings",
      cancel: "Cancel",
      refresh: "Refresh",
      logout: "Logout",
      loggingOut: "Logging out...",
      administrator: "Administrator",
    },

    login: {
      farmTitle: "SMART SOFT-SHELL CRAB FARM",
      tagline: "Technology alongside — Healthy crabs every day",
      featureMonitor: "Smart\nmonitoring",
      featureManage: "Easy\nmanagement",
      featureEnvironment: "Stable\nenvironment",
      featureYield: "Sustainable\nyield",
      welcome: "Admin sign in",
      description: "Follow CrabSense from the admin console.",
      username: "Username",
      usernamePlaceholder: "Admin account name",
      password: "Password",
      passwordPlaceholder: "Enter password",
      rememberMe: "Remember username",
      forgotPassword: "Forgot password?",
      showPassword: "Show password",
      hidePassword: "Hide password",
      signIn: "Sign in",
      signingIn: "Signing in...",
      or: "or",
      register: "No account yet? Register",
      loginFailedTitle: "Sign in failed",
      dismissError: "Dismiss",
      requiredUsername: "Please enter your username",
      requiredPassword: "Please enter your password",
      noAdminAccess:
        "This account is not a farm administrator or system administrator.",
      invalidCredentials:
        "Username or password is incorrect. Please check and try again.",
      copyright: "© 2026 CrabSense • Soft-shell crab farm",
      policy: "Policy",
      terms: "Terms",
      help: "Help",
      contact: "Contact",
    },

    settings: {
      eyebrow: "SYSTEM PREFERENCES",
      title: "Settings",
      description: "Manage your display and monitoring preferences.",
      display: "Display Preferences",
      displayDescription: "Choose your interface language.",
      darkMode: "Dark Mode",
      darkModeDescription: "Use the dark CrabSense interface.",
      language: "Language",
      languageDescription: "Choose your interface language.",
      monitoring: "Monitoring Preferences",
      monitoringDescription: "Configure your monitoring preferences.",
      refreshInterval: "Refresh Interval",
      refreshDescription: "Preferred update frequency (5–300 seconds).",
      seconds: "seconds",
      alerts: "Enable Alerts",
      alertsDescription: "Notification preference (integration pending).",
      unsaved: "You have unsaved changes.",
      upToDate: "All local preferences are up to date.",
      saved: "Settings saved successfully.",
      saveFailed: "Unable to save settings.",
      invalidInterval: "Refresh interval must be between 5 and 300 seconds.",
    },

    areaSelector: {
      label: "FARMING AREA",
      loading: "Loading areas...",
      loadError: "Unable to load farming areas",
      denied: "Area access denied. Check your session and assigned areas.",
      allAreas: "All farming areas",
      title: "Select farming area",
      search: "Search by area code or name...",
      count: "areas",
      assigned: "assigned areas",
      Active: "Active",
      Suspended: "Suspended",
      Closed: "Closed",
      refresh: "Refresh area list",
      empty: "No farming areas are assigned to this account.",
      chooseAgain: "The previous area is no longer available. Select another area in the header.",
      noMatches: "No matching farming areas.",
      stale: "Could not refresh. Showing the previous list.",
      boxes: "boxes",
      crabs: "crabs",
      noActiveAreas: "No active farming areas",
    },

    analytics: {
      // Header
      badge: "FARM ANALYTICS",
      title: "Performance Analytics",
      description:
        "Analyze survival, harvest, molting and operational performance for",
      allAreas: "all farming areas",
      refresh: "Refresh",
      refreshing: "Refreshing...",

      // Date filter
      dateRange: "Analytics date range",
      fromDate: "From Date",
      toDate: "To Date",

      // Common
      noData: "No data",
      unknownDate: "Unknown date",
      loading: "Loading analytics data",
      loadingDescription: "Loading analytics data, please wait.",
      crabs: "crabs",

      // KPI Grid
      kpiOverview: "Analytics key performance indicators",
      survivalRate: "Survival Rate",
      harvestWeight: "Harvest Weight",
      moltingRate: "Molting Rate",
      harvestRate: "Harvest Rate",
      aliveCrabs: "alive crabs",
      survivalCrabs: "survived or harvested crabs",
      harvestedCrabs: "harvested crabs",
      moltedCrabs: "molted crabs",
      operationalEfficiencyDescription: "Operational efficiency",

      // Harvest Trend Chart
      harvestCategory: "HARVEST",
      harvestTrend: "Harvest Trend",
      harvestTrendDescription: "Quantity and weight by harvest date.",
      noHarvestData: "No harvest data available.",
      harvestChartAria:
        "Harvest trend showing weight in kilograms and harvested crab quantity by date",
      weightKg: "Weight (kg)",
      quantityCrabs: "Quantity (crabs)",

      // Molting Panel
      moltingCategory: "MOLTING",
      moltingPerformance: "Molting Performance",
      selectedAreaDescription: "Area breakdown for",
      selectedFarmingArea: "selected farming area",
      overallMoltingDescription: "Overall farm molting performance",
      noMoltingData: "No molting data available",
      noMoltingBreakdown:
        "No molting breakdown was returned for the selected farming area.",
      moltingRateDescription:
        "Successful molt events in the cohort divided by the cohort size.",
      totalCrabs: "Total Crabs",
      molting: "Molting",
      molted: "Molted",
      moltingAmongHarvestedRate: "Molted before harvest",

      // Efficiency Panel
      operationsCategory: "OPERATIONS",
      operationalEfficiency: "Operational Efficiency",
      efficiencyDescription:
        "Survival, molting, harvest and mortality rates use the same cohort and event formulas as Dashboard KPI.",
      aliveRate: "Alive Rate",
      mortalityRate: "Mortality Rate",

      // Survival Panel
      survivalCategory: "POPULATION",
      populationOutcome: "Population Counts",
      populationDescription:
        "Counts for the selected cohort. Rates are shown in the KPI and operational efficiency sections.",
      survival: "Alive or harvested",
      mortality: "Mortality",
      harvested: "Harvested",
      total: "Total",
      alive: "Alive",
      dead: "Dead",

      // Error
      loadError: "Unable to load analytics",
      unexpectedError:
        "An unexpected error occurred while loading analytics data.",
      retry: "Try again",
      retrying: "Retrying...",
      dateRangeNote:
        "Date range filters Harvest, Survival, Molting and Operational Efficiency reports. Inventory is a current snapshot.",
      reportsAria: "Analytics reports",
    },

    notifications: {
      title: "Notifications",
      unread: "Unread",
      count: "unread",
      all: "All",
      close: "Close notifications",
      allAreas: "All assigned areas",
      readAll: "Mark all as read",
      more: "Show more notifications",
      loading: "Loading notifications…",
      empty: "No notifications in this area.",
      caughtUp: "No unread notifications.",
      failed: "Unable to load notifications.",
      saveFailed: "Could not mark as read. Please try again.",
      retry: "Retry",
      device_disconnect: "Device disconnected",
      kiosk_disconnect: "Kiosk disconnected",
      sensor_disconnect: "Sensor disconnected",
      sensor_threshold: "Sensor outside threshold",
      tank_empty: "Tank empty",
      tank_overflow: "Tank overflowing",
      ras_relay_on: "RAS relay turned on",
      ras_relay_off: "RAS relay turned off",
      rail_capture_failed: "Camera capture failed",
      rail_ai_failed: "Image analysis failed",
      verify: "Verify source",
      Acknowledged: "Acknowledged",
      Recovered: "Recovered",
      Resolved: "Resolved",
      InProgress: "In progress",
      Active: "Open",
    },
    dashboard: {
      // Header
      overviewBadge: "FARM OVERVIEW",
      overviewTitle: "Farm Overview",
      cards: {
        updated: "Updated at", current: "Current status", today: "Production today",
        crabs: "Crabs in culture", boxes: "Rearing boxes", alerts: "Alerts", devices: "IoT devices",
        stocking: "Newly stocked", molting: "Successful molts", harvest: "Harvest", mortality: "Deaths",
        molted: "Molted", unmolted: "No molt recorded", occupied: "In use", occupancy: "Occupancy",
        available: "Ready to stock", unavailable: "Unavailable", critical: "Critical", open: "open",
        toReceive: "Can acknowledge", online: "Online", offline: "Offline", unknown: "Unknown",
        error: "Device error", device: "Device", deviceDetails: "IoT device details", notes: "Notes",
        allStates: "All statuses", collapse: "Collapse device details", filterStatus: "Filter devices by status",
        pending_approval: "Pending approval", no_verified_heartbeat: "No verified signal",
        cameraVerified: "Image verified", cameraError: "Camera error",
        lastVerifiedFrame: "Last verified image", lastCameraCheck: "Last camera check",
        waterbench_camera_unverified: "No verified image yet", waterbench_camera_stale: "Camera check overdue",
        waterbench_camera_failed: "Image verification failed",
        upstream_kiosk_offline: "Kiosk offline", heartbeat_timeout: "Signal timed out",
        waterbench_peer_offline: "Kiosk reported link loss", device_error: "Device reported an error",
        maintenance: "Maintenance", oneCrab: "crab", crabUnit: "crabs", lot: "lot", lots: "lots",
        recorded: "Recorded", confirmed: "Confirmed", weight: "Total weight",
        back: "Back to Dashboard", empty: "No matching records.", failed: "Could not load the details.",
        boxesTitle: "Rearing box details", boxesList: "Rearing boxes", boxCode: "Box code", crabCode: "Crab code",
        searchBoxes: "Search by box code…", searchCrabs: "Search by crab code…", searchDevices: "Search by code or name…",
        allRows: "All rows", row: "Farming row", position: "Tier / Column", actions: "Actions", details: "Details",
        allBoxes: "Total boxes", allCrabs: "Total crabs", showing: "Showing", perPage: "rows", boxUnit: "boxes",
        reset: "Clear filters", close: "Close", list: "Records", rowCode: "Row code", reason: "Reason",
        held: "Reserved for stocking", inactiveArea: "Area inactive", inactiveRow: "Row inactive",
        notReady: "Box not ready for stocking", unavailableData: "Last update failed. Showing the previous result.",
        offlineData: "Offline. Waiting to reconnect.", noData: "No data in this area.",
        code: "Code", area: "Area", box: "Box", status: "Status", lotCode: "Lot", time: "Time",
        lastSignal: "Last signal", mass: "Weight", previous: "Previous", next: "Next", page: "Page",
      },
      overviewDescription:
        "Monitor farm operations, system health and recent activity across CrabSense.",
      overviewAria: "Dashboard overview",
      lastUpdated: "Last Updated",
      refresh: "Refresh",
      refreshing: "Refreshing...",
      refreshAria: "Refresh dashboard data",

      // KPI
      kpiAria: "Farm key performance indicators",
      kpiPeriod: "KPI period",
      kpiPeriodDescription:
        "Rates and harvest weight use the selected period and lot. With no period selected, all history is included; frozen inventory remains the current area snapshot.",
      inboundCrabLot: "Inbound crab lot",
      allCrabLots: "All lots",
      crabLotsUnavailable: "Unable to load crab lots",
      allTime: "All time",
      week: "Week",
      month: "Month",
      selectWeek: "Select ISO week",
      selectMonth: "Select month",
      survivalToHarvestRate: "Survival to harvest",
      successfulMoltingRate: "Successful molting rate",
      harvestRate: "Harvest rate",
      mortalityRate: "Mortality rate",
      totalHarvestWeightKg: "Total harvest weight",
      frozenInventoryWeightKg: "Frozen inventory weight",
      totalBoxes: "Total Boxes",
      registeredBoxes: "Registered farming boxes",
      totalCrabs: "Total Crabs",
      totalCrabsDescription: "Total crabs in the selected scope",
      liveCrabs: "Live Crabs",
      currentlyAlive: "Currently alive",
      activeBoxes: "Active Boxes",
      activeBoxesDescription: "Active, molting or occupied",
      openAlerts: "Open Alerts",
      requiresAttention: "Requires attention",
      viewDetails: "View details",
      noActiveAlerts: "No active alerts",
      action: "ACTION",
      clear: "CLEAR",
      iotOnline: "IoT Online",
      connectedDevices: "Connected devices",

      // Farm Health
      farmHealthCategory: "FARM HEALTH",
      overallHealth: "Overall Health",
      overallHealthScore: "Overall farm health score",
      unknown: "Unknown",
      farmHealthAria: "Farm health overview",
      farmOperationsAria: "Farm operations",

      // Health Breakdown
      systemHealthCategory: "SYSTEM HEALTH",
      healthBreakdown: "Health Breakdown",
      waterQuality: "Water Quality",
      crabHealth: "Crab Health",
      deviceStatus: "Device Status",

      // Health status
      excellent: "Excellent",
      healthy: "Healthy",
      good: "Good",
      normal: "Normal",
      warning: "Warning",
      critical: "Critical",
      danger: "Danger",
      poor: "Poor",

      // Recent Activity
      activityCategory: "ACTIVITY",
      recentActivity: "Recent Activity",
      noRecentActivity: "No recent activity.",
      timeUnavailable: "Time unavailable",

      // Today's Tasks
      operationsCategory: "OPERATIONS",
      todaysTasks: "Today's Tasks",
      noTasks: "No operational tasks today.",
      completed: "Completed",
      pending: "Pending",
      priorityHigh: "High",
      priorityMedium: "Medium",
      priorityLow: "Low",

      // Error
      loadError: "Unable to load dashboard",
      unexpectedError: "An unexpected error occurred.",
      retry: "Try again",

      // Loading
      loading: "Loading dashboard",
      loadingDescription: "Loading dashboard data, please wait.",
    },

    monitoring: {
      // Header
      badge: "FARM MONITORING",
      title: "Environment & Box Monitoring",
      description:
        "Monitor environmental conditions, device status and box health for",
      allAreas: "all farming areas",
      overview: "Monitoring overview",
      lastSynced: "Last synced",
      notSynced: "Not synced yet",
      timeUnavailable: "Time unavailable",
      refresh: "Refresh",
      refreshing: "Refreshing...",

      // Environment
      environmentMetrics: "Environmental monitoring metrics",
      waterTemperature: "Water Temperature",
      temperatureDescription: "Area water temperature",
      phLevel: "pH Level",
      phDescription: "Current pH measurement",
      dissolvedOxygen: "Dissolved Oxygen",
      oxygenDescription: "Current oxygen level",
      devicesOnline: "Devices Online",
      noRegisteredDevices: "No registered devices",
      devicesOnlineCount: "{online} of {total} devices online",
      autoRefresh: "Auto Refresh",
      every: "Every",
      syncingData: "Syncing monitoring data...",
      refreshActive: "Monitoring refresh is active",

      // Summary
      boxSummary: "Box monitoring summary",
      totalBoxes: "Total Boxes",
      healthy: "Healthy",
      warning: "Warning",
      critical: "Critical",
      offline: "Offline",
      unknown: "Unknown",
      online: "Online",
      good: "Good",
      excellent: "Excellent",
      danger: "Danger",
      normal: "Normal",

      // Box table
      boxStatus: "BOX STATUS",
      boxMonitoring: "Box Monitoring",
      boxDescription:
        "Health, water, device and alert status for monitored boxes.",
      columnBox: "Box",
      columnHealth: "Operational status",
      recordedAlerts: "Recorded alerts",
      assessmentUnavailable: "Assessment unavailable",
      offlineBoxCount: "Boxes in offline area",
      operationalEmpty: "Empty",
      operationalActive: "Active",
      operationalMolting: "Molting",
      operationalMaintenance: "Maintenance",
      operationalQuarantine: "Quarantine",
      operationalWatch: "Watch",
      operationalHarvested: "Harvested",
      columnScore: "Legacy score",
      columnWater: "Water",
      columnDevice: "Area IoT",
      columnAlerts: "Alerts",
      noBoxes: "No boxes available for this farming area.",
      noMatchingBoxes: "No boxes match the current filters.",

      // Search and filters
      searchAria: "Search monitoring boxes",
      searchPlaceholder: "Search box, row or area...",
      filterAria: "Filter boxes by status",
      allStatus: "All Status",

      // Errors
      loadError: "Unable to load monitoring",
      unexpectedError:
        "An unexpected error occurred while loading monitoring data.",
      retry: "Try again",
      retrying: "Retrying...",

      // Loading
      loading: "Loading monitoring data",
      loadingDescription: "Loading monitoring data, please wait.",
    },

    // ============================================
    // FARM MANAGEMENT - ENGLISH
    // ============================================

    farm: {
      // Header
      title: "Farm Management",
      category: "FARM STRUCTURE",
      structure: "FARM STRUCTURE",
      description: "Manage farming areas, rows and crab boxes for",
      overview: "Farm management overview",
      managementTitle: "Farm Management",
      managementOverview: "Farm management overview",
      managementDescription:
        "Manage farming areas, rows and crab boxes for {area}.",
      managementDescriptionPrefix:
        "Manage farming areas, rows and crab boxes for",
      allAreas: "all farming areas",
      allFarmingAreas: "all farming areas",

      // Summary
      summary: "Farm management summary",
      areas: "Areas",
      rows: "Rows",
      boxes: "Boxes",
      crabs: "Crabs",

      // General information
      capacity: "Capacity",
      unlimited: "Unlimited",
      active: "Active",
      inactive: "Inactive",
      closed: "Closed",
      selected: "Selected",
      location: "Location",
      region: "Region",
      address: "Address",
      descriptionLabel: "Description",
      status: "Status",
      actions: "Actions",

      // Actions
      edit: "Edit",
      deactivate: "Deactivate",
      reactivate: "Reactivate",
      clear: "Clear",
      refresh: "Refresh",
      refreshing: "Refreshing...",
      retry: "Retry",
      tryAgain: "Try again",
      cancel: "Cancel",
      confirm: "Confirm",
      confirmAction: "Confirm Action",
      processing: "Processing...",
      saving: "Saving...",
      saveChanges: "Save Changes",
      checking: "Checking...",
      deactivating: "Deactivating...",
      reactivating: "Reactivating...",
      clearing: "Clearing...",

      // Generated values
      systemGenerated: "System generated",
      autoGenerated: "Auto generated",

      // Selected items
      selectedArea: "Selected Area",
      selectedRow: "Selected Row",
      selectedBox: "Selected Box",
      selectedItem: "SELECTED ITEM",
      selectedAreaLabel: "SELECTED AREA",
      selectedRowLabel: "SELECTED ROW",
      selectedBoxLabel: "SELECTED BOX",

      // Confirmation modal
      actionCategory: "FARM MANAGEMENT ACTION",
      reviewAction: "Review the action before confirming.",

      // Loading
      loading: "Loading farm management",
      loadingManagement: "Loading farm management",
      loadingStructure: "Loading farm structure...",

      // Errors
      errorCategory: "FARM MANAGEMENT ERROR",
      loadError: "Unable to load farm management",
      unableToLoad: "Unable to load farm management",
      loadErrorDescription:
        "An unexpected error occurred while loading farm data.",
      unexpectedError: "An unexpected error occurred while loading farm data.",
      interrupted: "Data loading interrupted",
      dataLoadingInterrupted: "Data loading interrupted",
      connectionHelp:
        "Check your connection and retry. If the problem continues, check the API response in your browser's developer tools.",

      // Farm structure
      farmingArea: "FARMING AREA",
      farmingRow: "FARMING ROW",
      farmBox: "FARM BOX",
      areaCode: "AREA CODE",
      rowCode: "ROW CODE",
      boxCode: "BOX CODE",
      farmBoxFallback: "Farm box",
      noLocation: "No location",
      noAreaInfo: "No area information",
      parentArea: "Parent area",
      areaSize: "Area Size",
      established: "Established",
      sortOrder: "Sort Order",

      // Box statuses
      boxStatusEmpty: "Empty",
      boxStatusActive: "Active",
      boxStatusOccupied: "Occupied",
      boxStatusMolting: "Molting",
      boxStatusQuarantine: "Quarantine",
      boxStatusMaintenance: "Maintenance",
      boxStatusHarvested: "Harvested",
      boxStatusWatch: "Watch",
      boxWorkflowManaged: "Managed by the crab farming workflow.",

      // Validation
      nameRequired: "Name is required.",
    },

    // ============================================
    // FARMING AREAS - ENGLISH
    // ============================================

    farmAreas: {
      // Overview
      category: "FARMING AREAS",
      overview: "Area Overview",
      overviewDescription: "Select an area to view its rows and boxes.",
      viewAll: "View all areas",
      newArea: "New Area",
      createArea: "Create Area",
      editArea: "Edit Area",
      selectedMessage: "Selected farming area",

      // Empty state
      emptyTitle: "No farming areas available",
      emptyDescription:
        "Create your first farming area to start organizing rows and crab boxes.",
      createFirst: "Create First Area",

      // Form
      areaName: "Area Name",
      namePlaceholder: "e.g. Soft-shell Area A",
      locationPlaceholder: "e.g. North Zone",
      regionPlaceholder: "e.g. Mekong Delta",
      regionCode: "Region",
      subRegionCode: "Subregion",
      provinceCode: "Province / City",
      communeCode: "Commune / Ward / Special zone",
      addressGroup: "Farming area address",
      communeSource: "Commune data grouped by province",
      selectLevel: "Choose {level}",
      searchLevel: "Search {level}",
      noUnits: "No matches. Try a different name or code.",
      findingPlaces: "Searching in the selected locality…",
      noPlaces: "No matching places here. Keep typing or enter the address manually.",
      suggestFailed: "Suggestions are unavailable. You can type the address manually.",
      placeFailed: "Could not confirm this place. Retry, choose another result or drop a pin on the map.",
      addressLoading: "Loading address options…",
      addressError: "Could not load address options.",
      addressRetry: "Try again",
      incompleteAddress: "Choose all four address levels to complete this address.",
      detailRequired: "Enter the street address.",
      legacyRegion: "Saved region",
      detailAddress: "Street address",
      areaLocation: "Location within the farm",
      addressPlaceholder: "House number, street, village or hamlet",
      descriptionPlaceholder: "Optional farming area description...",
      editDescription: "Update farming area information.",
      createDescription: "Enter information for a new farming area.",

      // Validation
      nameRequired: "Area name is required.",
      dimensions: "Area dimensions",
      lengthMeters: "Length",
      widthMeters: "Width",
      heightMeters: "Height",
      autoSize: "Length × width",
      savedSize: "Previously recorded",
      measureHint: "Enter all three measurements to match the 3D view to this area.",
      dimensionRange: "From {min} to {max} m",
      dimensionPrecision: "Up to 3 decimal places",
      invalidDimensions: "Enter all three measurements within the limits shown for each field.",
      unmeasured: "Sample layout · Measurements unavailable",

      // API errors
      updateFailed: "Unable to update farming area.",
      createFailed: "Unable to create farming area.",

      // Deactivate area
      deactivateTitle: "Deactivate Area",
      deactivateDescription:
        "This farming area will remain in the system but will no longer appear in the active area list.",
      deactivateWarning: "Rows, boxes, and historical data are not deleted.",
      containsCrabs:
        "This farming area still contains active crabs. Move or harvest all crabs before deactivating the area.",
      activeRowsRemain:
        "Deactivate all active rows first. {count} active row(s) remain.",
      verifyFailed: "Unable to verify this farming area.",
      deactivateFailed: "Unable to deactivate farming area.",

      // Archived areas
      archivedCategory: "ARCHIVED AREAS",
      archivedTitle: "Inactive Farming Areas",
      archivedDescription: "Reactivate a previously closed farming area.",
      archivedAria: "Archived farming areas",
      archivedRefresh: "Refresh archived areas",
      archivedEmpty: "No archived farming areas",
      archivedEmptyDescription: "Inactive farming areas will appear here.",
      archivedLoadFailed: "Unable to load archived farming areas.",

      // Reactivate area
      reactivateTitle: "Reactivate Area",
      reactivateDescription:
        "This farming area will become active and will appear again in the active farming area list.",
      reactivateWarning:
        "Closed rows inside this area will remain closed and must be reactivated separately.",
      reactivateFailed: "Unable to reactivate farming area.",
    },

    // ============================================
    // FARMING ROWS - ENGLISH
    // ============================================

    farmRows: {
      // Overview
      category: "FARMING ROWS",
      overview: "Row Structure",
      structure: "Row Structure",
      structureDescription: "Manage rows in the selected farming area.",
      manageInArea: "Manage rows in {area}.",
      selectAreaBeforeCreate: "Select a farming area before creating a row.",

      // Selection
      clearSelection: "Clear row",
      clearRow: "Clear row",
      viewAll: "View all rows",

      // Actions
      newRow: "New Row",
      createRow: "Create Row",
      editRow: "Edit Row",
      createFirst: "Create First Row",

      // Select area
      selectArea: "Select a farming area",
      selectAreaDescription:
        "A row must belong to one farming area. Choose an area above or from the global area selector first.",
      selectAreaFirst: "Select a farming area first",

      // Empty state
      emptyTitle: "No farming rows available",
      emptyDescription: "Create the first row for this farming area.",

      // Form
      rowName: "Row Name",
      namePlaceholder: "e.g. Nursery Row 1",
      locationPlaceholder: "e.g. North side",
      frame: "Rack layout",
      tierCount: "Tiers",
      columnCount: "Columns per tier",
      frameSize: "Length × depth × height",
      frameHint: "First shelf at 78 cm · 32 cm between tiers · 1.5 cm between boxes. Saving the frame does not create boxes.",
      invalidFrame: "Enter two positive whole numbers. The maximum capacity is 500 boxes.",
      oldFrame: "Enter both counts to display this rack in 3D",
      frames: "Racks",
      loadingFrames: "Loading racks…",
      missingFrames: "Missing tier or column counts",
      outside: "Insufficient room for rack and aisle",
      clearance: { rear: "Behind", end: "Each end", aisle: "Front aisle" },
      frameError: "Could not load racks.",
      layoutError: "Could not load the saved layout. Showing automatic placement.",
      editLayout: "Edit floor plan",
      rasZone: "Shared RAS",
      layout: { stale: "Saved layout needs review", space: "Not enough space for parallel racks and RAS" },
      sortOrderHint: "Controls the display order of this row.",
      descriptionPlaceholder: "Optional row description...",
      editDescription: "Update the selected farming row.",
      createDescription: "Add a new row to the selected farming area.",

      // Validation
      nameRequired: "Row name is required.",
      areaRequired: "A farming area must be selected.",
      areaChanged:
        "The selected farming area has changed. Close this dialog and try again.",
      differentArea: "This row belongs to a different farming area.",
      invalidCapacity: "Capacity must be a whole number between 0 and 500.",
      invalidSortOrder:
        "Sort order must be a whole number greater than or equal to 0.",
      capacityTooSmall:
        "Capacity cannot be less than the current box count ({count}).",
      capacityBelowBoxes:
        "Capacity cannot be less than the current box count ({count}).",

      // API errors
      updateFailed: "Unable to update farming row.",
      createFailed: "Unable to create farming row.",

      // Deactivate row
      deactivateTitle: "Deactivate Row",
      deactivateDescription:
        "This farming row will remain in the system but will no longer appear in the active row list.",
      deactivateWarning:
        "Existing boxes are not deleted. Reactivate the row later if it needs to be used again.",
      containsCrabs:
        "This farming row still contains active crabs. Move or harvest all crabs before deactivating it.",
      containsOccupiedBoxes: "This row still contains crabs or occupied boxes.",
      deactivateFailed: "Unable to deactivate farming row.",

      // Archived rows
      archivedCategory: "ARCHIVED ROWS",
      archivedTitle: "Inactive Farming Rows",
      archivedAria: "Archived farming rows",
      archivedDescription: "Reactivate previously closed farming rows.",
      archivedEmpty: "No archived farming rows",
      archivedEmptyDescription: "Closed farming rows will appear here.",
      archivedLoadFailed: "Unable to load archived farming rows.",

      // Reactivate row
      reactivateTitle: "Reactivate Row",
      reactivateDescription:
        "This farming row will become active and will appear again in the active row list.",
      reactivateWarning: "Existing boxes remain unchanged.",
      reactivateFailed: "Unable to reactivate farming row.",
      reactivateParentFirst: "Reactivate the parent farming area first.",
      parentMustBeActive:
        "The parent farming area must be active before reactivating this row.",
    },

    // ============================================
    // FARM BOXES - ENGLISH
    // ============================================

    farmBoxes: {
      // Overview
      category: "FARM BOXES",
      inventory: "Box Inventory",
      qrColumn: "Box QR",
      viewQr: "View QR",
      downloadQr: "Download PNG",
      loadingQr: "Loading QR…",
      qrError: "Could not load the QR image.",
      retryQr: "Try again",
      inventoryAria: "Farm box inventory",
      boxesInside: "Boxes inside {row}.",
      selectRowBeforeCreate: "Select a farming row to view and create boxes.",

      // Search
      search: "Search boxes",
      searchPlaceholder: "Search boxes...",

      // Actions
      newBox: "New Box",
      createBox: "Create Box",
      editBox: "Edit Box",
      createFirst: "Create First Box",

      // Capacity
      selectRowFirst: "Select a row first",
      capacityReached: "Row capacity reached",

      // Select row
      selectRow: "Select a farming row",
      selectRowDescription:
        "A box must belong to one farming row. Select a row above before managing boxes.",

      // Empty state
      emptyTitle: "No boxes available",
      emptyDescription: "Create the first box for this farming row.",
      noSearchResults: "No boxes match your search",
      searchSuggestion: "Try a different code, status or crab tag.",

      // Table
      crabTag: "Crab Tag",
      boxColumn: "Box",
      rowColumn: "Row",

      // Validation
      codeRequired: "Box code is required.",
      rowRequired: "A farming row must be selected.",

      // Box form
      currentStatus: "Current box status",
      editDescription: "Update box information and administrative status.",
      createDescription:
        "Create a new empty box inside the selected farming row.",
      createNotice:
        "A new empty box will be created in the selected farming row.",

      // API errors
      updateFailed: "Unable to update box.",
      createFailed: "Unable to create box.",

      // Clear box
      clearBox: "Clear Box",
      clearDescription:
        "The box will remain in the system and will be reset to the empty state.",
      clearWarning:
        "Only clear this box after its crab has been moved or harvested.",
      containsCrab:
        "This box still contains a crab. Move or harvest the crab before clearing it.",
      alreadyEmpty: "Box is already empty.",
      clearFailed: "Unable to clear box.",
    },
  },

  // =====================================
  // VIETNAMESE
  // =====================================
  vi: {
    farmMap: {
      title: "Bản đồ trại", all: "Tất cả khu", titleCount: "khu đã định vị", unlocated: "Chưa có tọa độ",
      search: "Tìm tên, mã khu hoặc địa chỉ", retry: "Thử lại", refresh: "Làm mới",
      locate: "Định vị", locating: "Đang tìm tọa độ…", manual: "Đã đặt ghim thủ công",
      saved: "Vị trí đã lưu", ok: "Vị trí theo địa chỉ", notFound: "Không tìm thấy địa chỉ phù hợp. Chạm vào bản đồ để đặt ghim.",
      unavailable: "Chưa tra được tọa độ. Hãy thử lại hoặc đặt ghim trên bản đồ.",
      unconfigured: "Chưa cấu hình dịch vụ tra tọa độ.", tileError: "Chưa tải được bản đồ. Kiểm tra kết nối và khóa Maptiles.",
      map: "Bản đồ", satellite: "Vệ tinh", fit: "Xem tất cả ghim", edit: "Sửa khu", add: "Đặt vị trí",
      help: "Kéo ghim hoặc chạm vào bản đồ để chỉnh vị trí.", reset: "Tra lại", pin: "Vị trí khu nuôi",
      alert: "Cảnh báo", watch: "Theo dõi", normal: "Bình thường", closed: "Ngừng hoạt động", noAddress: "Chưa có địa chỉ",
      rows: "Dãy", boxes: "Hộp", crabs: "Cua", size: "Diện tích",
      error: "Không tải được các khu nuôi.", noResult: "Không có khu phù hợp", empty: "Bạn chưa được gán khu nuôi.",
      noPins: "Chưa có ghim. Chọn một khu để đặt vị trí.", same: "khu tại đây", view3D: "Xem 3D",
      position: "Vị trí", pick: "Đặt ghim", goTo: "Quản lý trang trại",
    },
    simulation: {
      orbit: "Kéo để xoay · Cuộn hoặc chụm hai ngón để thu phóng",
      top: "Nhìn từ trên xuống",
      zoomIn: "Phóng to",
      zoomOut: "Thu nhỏ",
      fullscreen: "Toàn màn hình",
      exitFullscreen: "Thoát toàn màn hình",
      reset: "Đặt lại góc nhìn",
      retry: "Thử lại",
      loadError: "Chưa tải được mô phỏng 3D.",
      webglError: "Chưa hiển thị được khu nuôi. Hãy kiểm tra WebGL 2 trên trình duyệt.",
    },
    nav: {
      dashboard: "Tổng quan",
      monitoring: "Giám sát",
      analytics: "Phân tích sản xuất",
      farmManagement: "Quản lý trang trại",
      farmMap: "Bản đồ trại",
      simulation: "Mô phỏng 3D",
      settings: "Cài đặt",
      mainMenu: "MENU CHÍNH",
      farmGroupOverview: "TỔNG QUAN",
      farmGroupMonitoring: "GIÁM SÁT & PHÂN TÍCH",
      farmGroupOperations: "VẬN HÀNH TRẠI",
      farmGroupAlerts: "CẢNH BÁO & BÁO CÁO",
      farmGroupPreferences: "TÙY CHỌN",
      farmAdminRole: "Quản trị viên trại",
      adminPortal: "CỔNG QUẢN TRỊ",
      platform: "Nền tảng CrabSense",
      mainNavigation: "Điều hướng chính",
      openNavigation: "Mở menu điều hướng",
      closeNavigation: "Đóng menu điều hướng",
      expandSidebar: "Mở rộng thanh bên",
      collapseSidebar: "Thu gọn thanh bên",
      farmWorkspace: "Không gian quản lý trang trại",
      workspaceDescription: "Giám sát và vận hành trang trại",
      systemMenu: "TÙY CHỌN",
      systemAdministration: "Quản trị hệ thống",
      systemOverview: "Tổng quan hệ thống",
      systemOverviewGroup: "TỔNG QUAN",
      systemDevicesGroup: "THIẾT BỊ & GIÁM SÁT",
      systemAiGroup: "AI & GHI HÌNH",
      systemDataGroup: "DỮ LIỆU & LƯU TRỮ",
      systemOperationsGroup: "BẢO MẬT & VẬN HÀNH",
      manageCameras: "Quản lý Camera",
      manageSensors: "Quản lý Sensor",
      manageControllers: "Quản lý Controller",
      rasEquipment: "Danh mục thiết bị RAS",
      rasController: "Bộ điều khiển RAS",
      manageKiosks: "Quản lý Kiosk",
      // 2026-11-30 00:25 (+07): mục khung ray camera.
      railManagement: "Khung ray camera",
      // 2026-12-01 00:29 (+07): trang này nay gồm cả thiết lập và điều khiển khung.
      railSetup: "Khung ray camera",
      frozenCabinets: "Quản lý tủ đông",
      deviceMonitoring: "Giám sát thiết bị",
      waterBenchTechnical: "Kỹ thuật WaterBench",
      aiManager: "Quản lý dịch vụ AI",
      aiTraining: "Chụp ảnh huấn luyện",
      aiSetup: "Thiết lập AI cua lột",
      recordingSchedule: "Quản lý lịch trình ghi hình",
      storageManagement: "Quản lý lưu trữ",
      backupRecovery: "Sao lưu và khôi phục",
      systemUsers: "Quản lý tài khoản",
      systemSecurity: "Bảo mật hệ thống",
      deviceManagement: "Quản lý thiết bị",
      cameraRecording: "Camera và ghi hình",
      aiServices: "Dịch vụ AI",
      storageBackup: "Lưu trữ và sao lưu",
      securityAccess: "Bảo mật và truy cập",
      systemLogs: "Nhật ký hệ thống",
      deviceAi: "THIẾT BỊ VÀ AI",
      infrastructure: "HẠ TẦNG",
      securityGroup: "BẢO MẬT",
      systemWorkspace: "Hạ tầng hệ thống",
      systemWorkspaceDescription:
        "Camera, cảm biến, bộ điều khiển và dịch vụ AI. Cấu hình lịch ghi hình và theo dõi trạng thái thiết bị. Quản lý lưu trữ, sao lưu, triển khai và bảo mật hệ thống.",
      systemRole: "System Administrator",
      employeeManagement: "Quản lý nhân viên",
      rasManagement: "Quản lý RAS",
      waterBench: "Phân tích nước",
      moltingAiHistory: "Lịch sử AI cua lột",
      alertManagement: "Quản lý cảnh báo",
      environmentalThresholds: "Ngưỡng môi trường",
      operationalReports: "Báo cáo vận hành",
    },

    common: {
      save: "Lưu cài đặt",
      cancel: "Hủy",
      refresh: "Làm mới",
      logout: "Đăng xuất",
      loggingOut: "Đang đăng xuất...",
      administrator: "Quản trị viên",
    },

    login: {
      farmTitle: "TRẠI NUÔI CUA LỘT THÔNG MINH",
      tagline: "Công nghệ đồng hành — Cua khỏe mỗi ngày",
      featureMonitor: "Giám sát\nthông minh",
      featureManage: "Quản lý\ndễ dàng",
      featureEnvironment: "Môi trường\nổn định",
      featureYield: "Năng suất\nbền vững",
      welcome: "Đăng nhập quản trị",
      description: "Theo dõi hệ thống ngay trên bảng quản trị.",
      username: "Tên đăng nhập",
      usernamePlaceholder: "Tên tài khoản quản trị",
      password: "Mật khẩu",
      passwordPlaceholder: "Nhập mật khẩu",
      rememberMe: "Ghi nhớ tên đăng nhập",
      forgotPassword: "Quên mật khẩu?",
      showPassword: "Hiện mật khẩu",
      hidePassword: "Ẩn mật khẩu",
      signIn: "Đăng nhập",
      signingIn: "Đang đăng nhập...",
      or: "hoặc",
      register: "Chưa có tài khoản? Đăng ký",
      loginFailedTitle: "Đăng nhập không thành công",
      dismissError: "Đóng",
      requiredUsername: "Vui lòng nhập tên đăng nhập",
      requiredPassword: "Vui lòng nhập mật khẩu",
      noAdminAccess:
        "Tài khoản không thuộc Farm Administrator, Farm Manager, Farm Staff hoặc System Administrator.",
      invalidCredentials:
        "Tên đăng nhập hoặc mật khẩu không chính xác. Vui lòng kiểm tra và thử lại.",
      copyright: "© 2026 CrabSense • Trại nuôi cua lột",
      policy: "Chính sách",
      terms: "Điều khoản",
      help: "Trợ giúp",
      contact: "Liên hệ",
    },

    settings: {
      eyebrow: "TÙY CHỌN HỆ THỐNG",

      title: "Cài đặt",

      description: "Quản lý tùy chọn hiển thị và giám sát.",

      display: "Tùy chọn hiển thị",

      displayDescription: "Chọn ngôn ngữ giao diện.",

      darkMode: "Chế độ tối",

      darkModeDescription: "Sử dụng giao diện tối của CrabSense.",

      language: "Ngôn ngữ",

      languageDescription: "Chọn ngôn ngữ giao diện.",

      monitoring: "Tùy chọn giám sát",

      monitoringDescription: "Thiết lập các tùy chọn giám sát.",

      refreshInterval: "Chu kỳ cập nhật",

      refreshDescription: "Thời gian tự động cập nhật từ 5–300 giây.",

      seconds: "giây",

      alerts: "Bật cảnh báo",

      alertsDescription: "Tùy chọn thông báo (chưa tích hợp).",

      unsaved: "Bạn có thay đổi chưa lưu.",

      upToDate: "Các tùy chọn đã được lưu.",

      saved: "Đã lưu cài đặt thành công.",

      saveFailed: "Không thể lưu cài đặt.",

      invalidInterval: "Chu kỳ cập nhật phải từ 5 đến 300 giây.",
    },

    areaSelector: {
      label: "KHU VỰC NUÔI",
      loading: "Đang tải khu vực...",
      loadError: "Không thể tải danh sách khu vực nuôi",
      denied: "Không có quyền xem khu nuôi. Vui lòng kiểm tra phiên đăng nhập và khu được phân công.",
      allAreas: "Tất cả khu nuôi",
      title: "Chọn khu nuôi",
      search: "Tìm theo mã hoặc tên khu nuôi...",
      count: "khu",
      assigned: "khu được phân công",
      Active: "Đang hoạt động",
      Suspended: "Tạm ngưng",
      Closed: "Ngừng hoạt động",
      refresh: "Làm mới danh sách khu nuôi",
      empty: "Tài khoản chưa được phân công khu nuôi.",
      chooseAgain: "Khu đã chọn không còn khả dụng. Vui lòng chọn lại khu nuôi ở đầu trang.",
      noMatches: "Không tìm thấy khu nuôi phù hợp.",
      stale: "Chưa thể cập nhật. Đang hiển thị danh sách trước đó.",
      boxes: "hộp",
      crabs: "cua",
      noActiveAreas: "Không có khu vực nuôi đang hoạt động",
    },

    analytics: {
      // Header
      badge: "PHÂN TÍCH TRANG TRẠI",
      title: "Phân tích hiệu suất",
      description:
        "Phân tích tỷ lệ sống, thu hoạch, lột xác và hiệu quả vận hành cho",
      allAreas: "tất cả khu vực nuôi",
      refresh: "Làm mới",
      refreshing: "Đang làm mới...",

      // Date filter
      dateRange: "Khoảng thời gian phân tích",
      fromDate: "Từ ngày",
      toDate: "Đến ngày",

      // Common
      noData: "Không có dữ liệu",
      unknownDate: "Không rõ ngày",
      loading: "Đang tải dữ liệu phân tích",
      loadingDescription: "Đang tải dữ liệu phân tích, vui lòng đợi.",
      crabs: "con cua",

      // KPI Grid
      kpiOverview: "Các chỉ số hiệu suất chính",
      survivalRate: "Tỷ lệ sống",
      harvestWeight: "Khối lượng thu hoạch",
      moltingRate: "Tỷ lệ lột xác",
      harvestRate: "Tỷ lệ thu hoạch",
      aliveCrabs: "con cua còn sống",
      survivalCrabs: "con cua còn sống hoặc đã thu hoạch",
      harvestedCrabs: "con cua đã thu hoạch",
      moltedCrabs: "con cua đã lột xác",
      operationalEfficiencyDescription: "Hiệu quả vận hành",

      // Harvest Trend Chart
      harvestCategory: "THU HOẠCH",
      harvestTrend: "Xu hướng thu hoạch",
      harvestTrendDescription: "Số lượng và khối lượng theo ngày thu hoạch.",
      noHarvestData: "Chưa có dữ liệu thu hoạch.",
      harvestChartAria:
        "Biểu đồ xu hướng thu hoạch theo khối lượng và số lượng cua từng ngày",
      weightKg: "Khối lượng (kg)",
      quantityCrabs: "Số lượng (con cua)",

      // Molting Panel
      moltingCategory: "LỘT XÁC",
      moltingPerformance: "Hiệu suất lột xác",
      selectedAreaDescription: "Thống kê lột xác tại",
      selectedFarmingArea: "khu vực nuôi đã chọn",
      overallMoltingDescription: "Tình hình lột xác trên toàn trang trại",
      noMoltingData: "Chưa có dữ liệu lột xác",
      noMoltingBreakdown: "Không có dữ liệu lột xác cho khu vực nuôi đã chọn.",
      moltingRateDescription:
        "Số cua lột thành công trong cohort chia cho tổng số cua của cohort.",
      totalCrabs: "Tổng số cua",
      molting: "Đang lột xác",
      molted: "Đã lột xác",
      moltingAmongHarvestedRate: "Đã lột trong số cua thu hoạch",

      // Efficiency Panel
      operationsCategory: "VẬN HÀNH",
      operationalEfficiency: "Hiệu quả vận hành",
      efficiencyDescription:
        "Tỷ lệ sống, lột xác, thu hoạch và tử vong dùng cùng cohort và công thức sự kiện như KPI Dashboard.",
      aliveRate: "Tỷ lệ còn sống",
      mortalityRate: "Tỷ lệ tử vong",

      // Survival Panel
      survivalCategory: "QUẦN THỂ",
      populationOutcome: "Số lượng cua theo trạng thái",
      populationDescription:
        "Số lượng của nhóm cua được chọn. Các tỷ lệ đã hiển thị trong KPI và phần hiệu quả vận hành.",
      survival: "Còn sống hoặc đã thu hoạch",
      mortality: "Tử vong",
      harvested: "Đã thu hoạch",
      total: "Tổng số",
      alive: "Còn sống",
      dead: "Đã chết",

      // Error
      loadError: "Không thể tải dữ liệu phân tích",
      unexpectedError: "Đã xảy ra lỗi khi tải dữ liệu phân tích.",
      retry: "Thử lại",
      retrying: "Đang thử lại...",

      dateRangeNote:
        "Khoảng thời gian lọc báo cáo Thu hoạch, Tỷ lệ sống, Lột xác và Hiệu quả vận hành. Tồn kho là ảnh chụp hiện tại.",
      reportsAria: "Các báo cáo phân tích",
    },

    notifications: {
      title: "Thông báo",
      unread: "Chưa đọc",
      count: "chưa đọc",
      all: "Tất cả",
      close: "Đóng thông báo",
      allAreas: "Tất cả khu phụ trách",
      readAll: "Đánh dấu tất cả đã đọc",
      more: "Xem thêm thông báo",
      loading: "Đang tải thông báo…",
      empty: "Chưa có thông báo trong phạm vi này.",
      caughtUp: "Bạn đã đọc hết thông báo.",
      failed: "Không tải được thông báo.",
      saveFailed: "Không thể đánh dấu đã đọc. Vui lòng thử lại.",
      retry: "Thử lại",
      device_disconnect: "Thiết bị mất kết nối",
      kiosk_disconnect: "Kiosk mất kết nối",
      sensor_disconnect: "Cảm biến mất kết nối",
      sensor_threshold: "Cảm biến vượt ngưỡng",
      tank_empty: "Bể cạn nước",
      tank_overflow: "Bể tràn nước",
      ras_relay_on: "Đã bật rơ-le RAS",
      ras_relay_off: "Đã tắt rơ-le RAS",
      rail_capture_failed: "Camera không chụp được ảnh",
      rail_ai_failed: "Phân tích ảnh thất bại",
      verify: "Cần xác minh",
      Acknowledged: "Đã tiếp nhận",
      Recovered: "Đã phục hồi",
      Resolved: "Đã xử lý",
      InProgress: "Đang xử lý",
      Active: "Đang mở",
    },
    dashboard: {
      // Header
      overviewBadge: "TỔNG QUAN TRANG TRẠI",
      overviewTitle: "Tổng quan trang trại",
      cards: {
        updated: "Cập nhật lúc", current: "Tình hình hiện tại", today: "Sản xuất hôm nay",
        crabs: "Cua đang nuôi", boxes: "Hộp nuôi", alerts: "Cảnh báo", devices: "Thiết bị IoT",
        stocking: "Thả mới", molting: "Lột thành công", harvest: "Thu hoạch", mortality: "Cua chết",
        molted: "Đã lột", unmolted: "Chưa ghi nhận lột", occupied: "Đang sử dụng", occupancy: "Lấp đầy",
        available: "Sẵn sàng", unavailable: "Không khả dụng", critical: "Nghiêm trọng", open: "đang mở",
        toReceive: "Có thể tiếp nhận", online: "Trực tuyến", offline: "Mất kết nối", unknown: "Chưa xác định",
        error: "Thiết bị lỗi", device: "Thiết bị", deviceDetails: "Chi tiết thiết bị IoT", notes: "Ghi chú",
        allStates: "Tất cả trạng thái", collapse: "Thu gọn chi tiết thiết bị", filterStatus: "Lọc theo trạng thái thiết bị",
        pending_approval: "Chờ phê duyệt", no_verified_heartbeat: "Chưa có tín hiệu xác minh",
        cameraVerified: "Đã xác minh ảnh", cameraError: "Lỗi camera",
        lastVerifiedFrame: "Ảnh hợp lệ gần nhất", lastCameraCheck: "Lần kiểm tra camera",
        waterbench_camera_unverified: "Chưa có ảnh xác minh", waterbench_camera_stale: "Quá hạn kiểm tra camera",
        waterbench_camera_failed: "Không xác minh được ảnh",
        upstream_kiosk_offline: "Kiosk mất kết nối", heartbeat_timeout: "Quá hạn tín hiệu",
        waterbench_peer_offline: "Kiosk báo mất kết nối với board", device_error: "Thiết bị báo lỗi",
        maintenance: "Bảo trì", oneCrab: "con", crabUnit: "con", lot: "lô nuôi", lots: "lô nuôi",
        recorded: "Đã ghi nhận", confirmed: "Đã xác nhận", weight: "Tổng khối lượng",
        back: "Quay lại Dashboard", empty: "Không có bản ghi phù hợp.", failed: "Không tải được danh sách chi tiết.",
        boxesTitle: "Chi tiết hộp nuôi", boxesList: "Danh sách hộp nuôi", boxCode: "Mã hộp", crabCode: "Mã cua",
        searchBoxes: "Tìm mã hộp…", searchCrabs: "Tìm mã cua…", searchDevices: "Tìm mã hoặc tên thiết bị…",
        allRows: "Tất cả dãy", row: "Dãy nuôi", position: "Tầng / Cột", actions: "Thao tác", details: "Chi tiết",
        allBoxes: "Tổng hộp", allCrabs: "Tổng cua", showing: "Hiển thị", perPage: "dòng", boxUnit: "hộp",
        reset: "Xóa bộ lọc", close: "Đóng", list: "Danh sách", rowCode: "Mã dãy", reason: "Lý do",
        held: "Đang giữ chỗ để thả cua", inactiveArea: "Khu nuôi ngừng hoạt động", inactiveRow: "Dãy nuôi ngừng hoạt động",
        notReady: "Hộp chưa sẵn sàng để thả cua", unavailableData: "Cập nhật thất bại. Đang hiển thị dữ liệu lần trước.",
        offlineData: "Mất kết nối. Đang chờ kết nối lại.", noData: "Chưa có dữ liệu trong phạm vi đã chọn.",
        code: "Mã", area: "Khu nuôi", box: "Hộp", status: "Trạng thái", lotCode: "Lô nuôi", time: "Thời điểm",
        lastSignal: "Tín hiệu gần nhất", mass: "Khối lượng", previous: "Trước", next: "Sau", page: "Trang",
      },
      overviewDescription:
        "Theo dõi hoạt động nuôi cua, sức khỏe hệ thống và các hoạt động gần đây trên CrabSense.",
      overviewAria: "Tổng quan bảng điều khiển",
      lastUpdated: "Cập nhật lần cuối",
      refresh: "Làm mới",
      refreshing: "Đang làm mới...",
      refreshAria: "Làm mới dữ liệu bảng điều khiển",

      farmHealthAria: "Tổng quan sức khỏe trang trại",
      farmOperationsAria: "Hoạt động vận hành trang trại",

      // KPI
      kpiAria: "Các chỉ số chính của trang trại",
      kpiPeriod: "Kỳ KPI",
      kpiPeriodDescription:
        "Các tỷ lệ và khối lượng thu hoạch lọc theo kỳ và lô đã chọn. Nếu không chọn kỳ, dữ liệu được tính toàn bộ lịch sử; tồn kho đông vẫn là số hiện tại của khu.",
      inboundCrabLot: "Lô cua nhập",
      allCrabLots: "Tất cả lô",
      crabLotsUnavailable: "Không tải được danh sách lô cua",
      allTime: "Toàn thời gian",
      week: "Tuần",
      month: "Tháng",
      selectWeek: "Chọn tuần ISO",
      selectMonth: "Chọn tháng",
      survivalToHarvestRate: "Tỷ lệ sống đến thu hoạch",
      successfulMoltingRate: "Tỷ lệ lột thành công",
      harvestRate: "Tỷ lệ thu hoạch",
      mortalityRate: "Tỷ lệ chết",
      totalHarvestWeightKg: "Tổng khối lượng thu hoạch",
      frozenInventoryWeightKg: "Khối lượng tồn kho đông",
      totalBoxes: "Tổng số hộp",
      registeredBoxes: "Số hộp nuôi đã đăng ký",
      totalCrabs: "Tổng số cua",
      totalCrabsDescription: "Tổng số cua trong phạm vi đang chọn",
      liveCrabs: "Cua còn sống",
      currentlyAlive: "Số cua hiện còn sống",
      activeBoxes: "Hộp đang hoạt động",
      activeBoxesDescription:
        "Đang hoạt động, có cua lột xác hoặc đang chứa cua",
      openAlerts: "Cảnh báo chưa xử lý",
      requiresAttention: "Cần chú ý",
      viewDetails: "Xem chi tiết",
      noActiveAlerts: "Không có cảnh báo đang hoạt động",
      action: "CẦN XỬ LÝ",
      clear: "BÌNH THƯỜNG",
      iotOnline: "IoT trực tuyến",
      connectedDevices: "Thiết bị đã kết nối",

      // Farm Health
      farmHealthCategory: "SỨC KHỎE TRANG TRẠI",
      overallHealth: "Sức khỏe tổng thể",
      overallHealthScore: "Điểm sức khỏe tổng thể của trang trại",
      unknown: "Không xác định",

      // Health Breakdown
      systemHealthCategory: "SỨC KHỎE HỆ THỐNG",
      healthBreakdown: "Chi tiết sức khỏe hệ thống",
      waterQuality: "Chất lượng nước",
      crabHealth: "Sức khỏe cua",
      deviceStatus: "Trạng thái thiết bị",

      // Health status
      excellent: "Xuất sắc",
      healthy: "Khỏe mạnh",
      good: "Tốt",
      normal: "Bình thường",
      warning: "Cảnh báo",
      critical: "Nguy cấp",
      danger: "Nguy hiểm",
      poor: "Kém",

      // Recent Activity
      activityCategory: "HOẠT ĐỘNG",
      recentActivity: "Hoạt động gần đây",
      noRecentActivity: "Chưa có hoạt động gần đây.",
      timeUnavailable: "Không có thông tin thời gian",

      // Today's Tasks
      operationsCategory: "VẬN HÀNH",
      todaysTasks: "Công việc hôm nay",
      noTasks: "Hôm nay chưa có công việc vận hành.",
      completed: "Đã hoàn thành",
      pending: "Chưa hoàn thành",
      priorityHigh: "Cao",
      priorityMedium: "Trung bình",
      priorityLow: "Thấp",

      // Error
      loadError: "Không thể tải bảng điều khiển",
      unexpectedError: "Đã xảy ra lỗi không mong muốn.",
      retry: "Thử lại",

      // Loading
      loading: "Đang tải bảng điều khiển",
      loadingDescription: "Đang tải dữ liệu bảng điều khiển, vui lòng đợi.",
    },

    monitoring: {
      // Header
      badge: "GIÁM SÁT TRANG TRẠI",
      title: "Giám sát môi trường và hộp nuôi",
      description:
        "Theo dõi điều kiện môi trường, trạng thái thiết bị và sức khỏe hộp nuôi tại",
      allAreas: "tất cả khu vực nuôi",
      overview: "Tổng quan giám sát",
      lastSynced: "Đồng bộ lần cuối",
      notSynced: "Chưa đồng bộ",
      timeUnavailable: "Không có thông tin thời gian",
      refresh: "Làm mới",
      refreshing: "Đang làm mới...",

      // Environment
      environmentMetrics: "Các chỉ số giám sát môi trường",
      waterTemperature: "Nhiệt độ nước",
      temperatureDescription: "Nhiệt độ nước trong khu vực nuôi",
      phLevel: "Độ pH",
      phDescription: "Giá trị pH hiện tại",
      dissolvedOxygen: "Oxy hòa tan",
      oxygenDescription: "Nồng độ oxy hòa tan hiện tại",
      devicesOnline: "Thiết bị trực tuyến",
      noRegisteredDevices: "Chưa có thiết bị được đăng ký",
      devicesOnlineCount: "{online}/{total} thiết bị đang trực tuyến",
      autoRefresh: "Tự động làm mới",
      every: "Mỗi",
      syncingData: "Đang đồng bộ dữ liệu giám sát...",
      refreshActive: "Chức năng tự động làm mới đang hoạt động",

      // Summary
      boxSummary: "Tổng quan trạng thái hộp nuôi",
      totalBoxes: "Tổng số hộp",
      healthy: "Khỏe mạnh",
      warning: "Cảnh báo",
      critical: "Nguy cấp",
      offline: "Ngoại tuyến",
      unknown: "Không xác định",
      online: "Trực tuyến",
      good: "Tốt",
      excellent: "Rất tốt",
      danger: "Nguy hiểm",
      normal: "Bình thường",

      // Box table
      boxStatus: "TRẠNG THÁI HỘP NUÔI",
      boxMonitoring: "Giám sát hộp nuôi",
      boxDescription:
        "Theo dõi sức khỏe, chất lượng nước, thiết bị và cảnh báo của các hộp nuôi.",
      columnBox: "Hộp nuôi",
      columnHealth: "Trạng thái nghiệp vụ",
      recordedAlerts: "Có cảnh báo ghi nhận",
      assessmentUnavailable: "Chưa có đánh giá xác minh",
      offlineBoxCount: "Hộp thuộc khu mất kết nối",
      operationalEmpty: "Trống",
      operationalActive: "Đang nuôi",
      operationalMolting: "Đang lột xác",
      operationalMaintenance: "Bảo trì",
      operationalQuarantine: "Cách ly",
      operationalWatch: "Theo dõi",
      operationalHarvested: "Đã thu hoạch",
      columnScore: "Điểm quy tắc cũ",
      columnWater: "Nước",
      columnDevice: "IoT của khu",
      columnAlerts: "Cảnh báo",
      noBoxes: "Không có hộp nuôi trong khu vực này.",
      noMatchingBoxes: "Không có hộp nuôi phù hợp với bộ lọc hiện tại.",

      // Search and filters
      searchAria: "Tìm kiếm hộp nuôi đang giám sát",
      searchPlaceholder: "Tìm hộp nuôi, hàng hoặc khu vực...",
      filterAria: "Lọc hộp nuôi theo trạng thái",
      allStatus: "Tất cả trạng thái",

      // Errors
      loadError: "Không thể tải dữ liệu giám sát",
      unexpectedError: "Đã xảy ra lỗi khi tải dữ liệu giám sát.",
      retry: "Thử lại",
      retrying: "Đang thử lại...",

      // Loading
      loading: "Đang tải dữ liệu giám sát",
      loadingDescription: "Đang tải dữ liệu giám sát, vui lòng đợi.",
    },

    // ============================================
    // FARM MANAGEMENT - VIETNAMESE
    // ============================================

    farm: {
      // Header
      title: "Quản lý trang trại",
      category: "CẤU TRÚC TRANG TRẠI",
      structure: "CẤU TRÚC TRANG TRẠI",
      description: "Quản lý khu vực nuôi, hàng nuôi và hộp nuôi cua tại",
      overview: "Tổng quan quản lý trang trại",
      managementTitle: "Quản lý trang trại",
      managementOverview: "Tổng quan quản lý trang trại",
      managementDescription:
        "Quản lý khu vực nuôi, hàng nuôi và hộp nuôi cua tại {area}.",
      managementDescriptionPrefix:
        "Quản lý khu vực nuôi, hàng nuôi và hộp nuôi cua tại",
      allAreas: "tất cả khu vực nuôi",
      allFarmingAreas: "tất cả khu vực nuôi",

      // Summary
      summary: "Tổng quan quản lý trang trại",
      areas: "Khu vực",
      rows: "Hàng nuôi",
      boxes: "Hộp nuôi",
      crabs: "Cua",

      // General information
      capacity: "Sức chứa",
      unlimited: "Không giới hạn",
      active: "Đang hoạt động",
      inactive: "Ngừng hoạt động",
      closed: "Đã đóng",
      selected: "Đã chọn",
      location: "Vị trí",
      region: "Vùng",
      address: "Địa chỉ",
      descriptionLabel: "Mô tả",
      status: "Trạng thái",
      actions: "Thao tác",

      // Actions
      edit: "Chỉnh sửa",
      deactivate: "Ngừng hoạt động",
      reactivate: "Kích hoạt lại",
      clear: "Làm trống",
      refresh: "Làm mới",
      refreshing: "Đang làm mới...",
      retry: "Thử lại",
      tryAgain: "Thử lại",
      cancel: "Hủy",
      confirm: "Xác nhận",
      confirmAction: "Xác nhận thao tác",
      processing: "Đang xử lý...",
      saving: "Đang lưu...",
      saveChanges: "Lưu thay đổi",
      checking: "Đang kiểm tra...",
      deactivating: "Đang ngừng hoạt động...",
      reactivating: "Đang kích hoạt lại...",
      clearing: "Đang làm trống...",

      // Generated values
      systemGenerated: "Hệ thống tự tạo",
      autoGenerated: "Tự động tạo",

      // Selected items
      selectedArea: "Khu vực đã chọn",
      selectedRow: "Hàng nuôi đã chọn",
      selectedBox: "Hộp nuôi đã chọn",
      selectedItem: "MỤC ĐÃ CHỌN",
      selectedAreaLabel: "KHU VỰC ĐÃ CHỌN",
      selectedRowLabel: "HÀNG NUÔI ĐÃ CHỌN",
      selectedBoxLabel: "HỘP NUÔI ĐÃ CHỌN",

      // Confirmation modal
      actionCategory: "THAO TÁC QUẢN LÝ TRANG TRẠI",
      reviewAction: "Kiểm tra thao tác trước khi xác nhận.",

      // Loading
      loading: "Đang tải quản lý trang trại",
      loadingManagement: "Đang tải dữ liệu quản lý trang trại",
      loadingStructure: "Đang tải cấu trúc trang trại...",

      // Errors
      errorCategory: "LỖI QUẢN LÝ TRANG TRẠI",
      loadError: "Không thể tải dữ liệu quản lý trang trại",
      unableToLoad: "Không thể tải dữ liệu quản lý trang trại",
      loadErrorDescription: "Đã xảy ra lỗi khi tải dữ liệu trang trại.",
      unexpectedError:
        "Đã xảy ra lỗi không mong muốn khi tải dữ liệu trang trại.",
      interrupted: "Quá trình tải dữ liệu bị gián đoạn",
      dataLoadingInterrupted: "Quá trình tải dữ liệu bị gián đoạn",
      connectionHelp:
        "Kiểm tra kết nối và thử lại. Nếu lỗi tiếp diễn, hãy kiểm tra phản hồi API trong công cụ dành cho nhà phát triển của trình duyệt.",

      // Farm structure
      farmingArea: "KHU VỰC NUÔI",
      farmingRow: "HÀNG NUÔI",
      farmBox: "HỘP NUÔI",
      areaCode: "MÃ KHU VỰC",
      rowCode: "MÃ HÀNG",
      boxCode: "MÃ HỘP",
      farmBoxFallback: "Hộp nuôi",
      noLocation: "Chưa có vị trí",
      noAreaInfo: "Chưa có thông tin khu vực",
      parentArea: "Khu vực cha",
      areaSize: "Diện tích khu vực",
      established: "Ngày thành lập",
      sortOrder: "Thứ tự hiển thị",

      // Box statuses
      boxStatusEmpty: "Trống",
      boxStatusActive: "Đang hoạt động",
      boxStatusOccupied: "Đang có cua",
      boxStatusMolting: "Đang lột xác",
      boxStatusQuarantine: "Cách ly",
      boxStatusMaintenance: "Bảo trì",
      boxStatusHarvested: "Đã thu hoạch",
      boxStatusWatch: "Cần theo dõi",
      boxWorkflowManaged: "Trạng thái được quản lý bởi quy trình nuôi cua.",

      // Validation
      nameRequired: "Tên là bắt buộc.",
    },

    // ============================================
    // FARMING AREAS - VIETNAMESE
    // ============================================

    farmAreas: {
      // Overview
      category: "KHU VỰC NUÔI",
      overview: "Tổng quan khu vực nuôi",
      overviewDescription: "Chọn khu vực để xem các hàng nuôi và hộp nuôi.",
      viewAll: "Xem tất cả khu vực",
      newArea: "Thêm khu vực",
      createArea: "Tạo khu vực",
      editArea: "Chỉnh sửa khu vực",
      selectedMessage: "Khu vực nuôi đang chọn",

      // Empty state
      emptyTitle: "Chưa có khu vực nuôi",
      emptyDescription:
        "Tạo khu vực nuôi đầu tiên để bắt đầu tổ chức các hàng nuôi và hộp cua.",
      createFirst: "Tạo khu vực đầu tiên",

      // Form
      areaName: "Tên khu vực",
      namePlaceholder: "Ví dụ: Khu cua lột A",
      locationPlaceholder: "Ví dụ: Khu phía Bắc",
      regionPlaceholder: "Ví dụ: Đồng bằng sông Cửu Long",
      regionCode: "Miền",
      subRegionCode: "Vùng",
      provinceCode: "Tỉnh / Thành phố",
      communeCode: "Xã / Phường / Đặc khu",
      addressGroup: "Địa chỉ khu nuôi",
      communeSource: "Dữ liệu cấp xã theo tỉnh",
      selectLevel: "Chọn {level}",
      searchLevel: "Tìm {level}",
      noUnits: "Không tìm thấy. Thử tên hoặc mã khác.",
      findingPlaces: "Đang tìm trong địa bàn đã chọn…",
      noPlaces: "Chưa có gợi ý trong địa bàn này. Bạn có thể gõ tiếp hoặc nhập tay.",
      suggestFailed: "Chưa tải được gợi ý. Bạn vẫn có thể nhập địa chỉ bằng tay.",
      placeFailed: "Chưa xác nhận được vị trí. Hãy tra lại, chọn gợi ý khác hoặc chạm bản đồ để đặt ghim.",
      addressLoading: "Đang tải danh mục địa chỉ…",
      addressError: "Không tải được danh mục địa chỉ.",
      addressRetry: "Thử lại",
      incompleteAddress: "Hãy chọn đủ miền, vùng, tỉnh thành và xã, phường hoặc đặc khu.",
      detailRequired: "Vui lòng nhập địa chỉ chi tiết.",
      legacyRegion: "Vùng đã lưu",
      detailAddress: "Địa chỉ chi tiết",
      areaLocation: "Vị trí trong trại",
      addressPlaceholder: "Số nhà, đường, thôn hoặc ấp",
      descriptionPlaceholder: "Mô tả khu vực nuôi (không bắt buộc)...",
      editDescription: "Cập nhật thông tin khu vực nuôi.",
      createDescription: "Nhập thông tin cho khu vực nuôi mới.",

      // Validation
      nameRequired: "Vui lòng nhập tên khu vực.",
      dimensions: "Kích thước khu nuôi",
      lengthMeters: "Chiều dài",
      widthMeters: "Chiều rộng",
      heightMeters: "Chiều cao",
      autoSize: "Dài × rộng",
      savedSize: "Đã lưu trước đây",
      measureHint: "Nhập đủ ba số đo để mô phỏng 3D đúng kích thước khu.",
      dimensionRange: "Từ {min} đến {max} m",
      dimensionPrecision: "Tối đa 3 chữ số thập phân",
      invalidDimensions: "Nhập đủ ba số đo trong giới hạn ghi dưới từng ô.",
      unmeasured: "Khung minh họa · Chưa có đủ số đo",

      // API errors
      updateFailed: "Không thể cập nhật khu vực nuôi.",
      createFailed: "Không thể tạo khu vực nuôi.",

      // Deactivate area
      deactivateTitle: "Ngừng hoạt động khu vực",
      deactivateDescription:
        "Khu vực này vẫn được lưu trong hệ thống nhưng không còn xuất hiện trong danh sách khu vực đang hoạt động.",
      deactivateWarning:
        "Các hàng nuôi, hộp nuôi và dữ liệu lịch sử sẽ không bị xóa.",
      containsCrabs:
        "Khu vực này vẫn còn cua đang nuôi. Hãy chuyển hoặc thu hoạch toàn bộ cua trước khi ngừng hoạt động.",
      activeRowsRemain:
        "Hãy ngừng hoạt động tất cả hàng nuôi trước. Hiện còn {count} hàng đang hoạt động.",
      verifyFailed: "Không thể kiểm tra khu vực nuôi này.",
      deactivateFailed: "Không thể ngừng hoạt động khu vực nuôi.",

      // Archived areas
      archivedCategory: "KHU VỰC ĐÃ LƯU TRỮ",
      archivedTitle: "Khu vực nuôi ngừng hoạt động",
      archivedDescription: "Kích hoạt lại khu vực nuôi đã đóng trước đó.",
      archivedAria: "Các khu vực nuôi đã lưu trữ",
      archivedRefresh: "Làm mới khu vực đã lưu trữ",
      archivedEmpty: "Chưa có khu vực đã lưu trữ",
      archivedEmptyDescription:
        "Các khu vực ngừng hoạt động sẽ xuất hiện tại đây.",
      archivedLoadFailed: "Không thể tải danh sách khu vực đã lưu trữ.",

      // Reactivate area
      reactivateTitle: "Kích hoạt lại khu vực",
      reactivateDescription:
        "Khu vực này sẽ hoạt động trở lại và xuất hiện trong danh sách khu vực nuôi đang hoạt động.",
      reactivateWarning:
        "Những hàng nuôi đã đóng trong khu vực này vẫn được giữ ở trạng thái đóng và cần kích hoạt riêng.",
      reactivateFailed: "Không thể kích hoạt lại khu vực nuôi.",
    },

    // ============================================
    // FARMING ROWS - VIETNAMESE
    // ============================================

    farmRows: {
      // Overview
      category: "HÀNG NUÔI",
      overview: "Cấu trúc hàng nuôi",
      structure: "Cấu trúc hàng nuôi",
      structureDescription: "Quản lý các hàng nuôi trong khu vực đang chọn.",
      manageInArea: "Quản lý các hàng nuôi trong {area}.",
      selectAreaBeforeCreate: "Chọn khu vực nuôi trước khi tạo hàng nuôi.",

      // Selection
      clearSelection: "Bỏ chọn hàng",
      clearRow: "Bỏ chọn hàng",
      viewAll: "Xem tất cả hàng nuôi",

      // Actions
      newRow: "Thêm hàng nuôi",
      createRow: "Tạo hàng nuôi",
      editRow: "Chỉnh sửa hàng nuôi",
      createFirst: "Tạo hàng nuôi đầu tiên",

      // Select area
      selectArea: "Chọn khu vực nuôi",
      selectAreaDescription:
        "Mỗi hàng nuôi phải thuộc một khu vực. Hãy chọn khu vực phía trên hoặc trong bộ chọn khu vực chung.",
      selectAreaFirst: "Vui lòng chọn khu vực nuôi trước",

      // Empty state
      emptyTitle: "Chưa có hàng nuôi",
      emptyDescription: "Tạo hàng nuôi đầu tiên cho khu vực này.",

      // Form
      rowName: "Tên hàng nuôi",
      namePlaceholder: "Ví dụ: Hàng ươm số 1",
      locationPlaceholder: "Ví dụ: Phía Bắc",
      frame: "Khung dãy",
      tierCount: "Số tầng",
      columnCount: "Số cột mỗi tầng",
      frameSize: "Dài × rộng × cao",
      frameHint: "Chân cao 78 cm · Các tầng cách nhau 32 cm · Khe giữa hai hộp 1,5 cm. Bạn có thể thêm hộp sau khi lưu dãy.",
      invalidFrame: "Nhập số tầng và số cột là số nguyên dương. Sức chứa tối đa 500 hộp.",
      oldFrame: "Nhập đủ số tầng và số cột để hiển thị khung 3D",
      frames: "Khung dãy",
      loadingFrames: "Đang tải khung dãy…",
      missingFrames: "Chưa có số tầng và số cột",
      outside: "Chưa đủ chỗ cho kệ và lối đi",
      clearance: { rear: "Sau kệ", end: "Mỗi đầu", aisle: "Lối đi" },
      frameError: "Không tải được khung dãy.",
      layoutError: "Không tải được bố trí đã lưu. Đang hiển thị bố trí tự động.",
      editLayout: "Chỉnh mặt bằng",
      rasZone: "RAS chung",
      layout: { stale: "Bố trí đã lưu cần cập nhật", space: "Thiếu chỗ cho hai kệ song song và RAS" },
      sortOrderHint: "Điều chỉnh thứ tự hiển thị của hàng nuôi.",
      descriptionPlaceholder: "Mô tả hàng nuôi (không bắt buộc)...",
      editDescription: "Cập nhật thông tin hàng nuôi đã chọn.",
      createDescription: "Thêm hàng mới vào khu vực nuôi đã chọn.",

      // Validation
      nameRequired: "Vui lòng nhập tên hàng nuôi.",
      areaRequired: "Vui lòng chọn một khu vực nuôi.",
      areaChanged:
        "Khu vực đang chọn đã thay đổi. Hãy đóng hộp thoại và thử lại.",
      differentArea: "Hàng nuôi này thuộc một khu vực khác.",
      invalidCapacity: "Sức chứa phải là số nguyên từ 0 đến 500.",
      invalidSortOrder:
        "Thứ tự hiển thị phải là số nguyên lớn hơn hoặc bằng 0.",
      capacityTooSmall:
        "Sức chứa không được nhỏ hơn số hộp hiện tại ({count}).",
      capacityBelowBoxes:
        "Sức chứa không được nhỏ hơn số hộp hiện tại ({count}).",

      // API errors
      updateFailed: "Không thể cập nhật hàng nuôi.",
      createFailed: "Không thể tạo hàng nuôi.",

      // Deactivate row
      deactivateTitle: "Ngừng hoạt động hàng nuôi",
      deactivateDescription:
        "Hàng nuôi này vẫn được lưu trong hệ thống nhưng không xuất hiện trong danh sách hàng đang hoạt động.",
      deactivateWarning:
        "Các hộp nuôi hiện có không bị xóa. Bạn có thể kích hoạt lại hàng nuôi khi cần.",
      containsCrabs:
        "Hàng nuôi này vẫn còn cua. Hãy chuyển hoặc thu hoạch hết cua trước khi ngừng hoạt động.",
      containsOccupiedBoxes: "Hàng nuôi này vẫn còn cua hoặc hộp đang có cua.",
      deactivateFailed: "Không thể ngừng hoạt động hàng nuôi.",

      // Archived rows
      archivedCategory: "HÀNG NUÔI ĐÃ LƯU TRỮ",
      archivedTitle: "Hàng nuôi ngừng hoạt động",
      archivedAria: "Các hàng nuôi đã lưu trữ",
      archivedDescription: "Kích hoạt lại các hàng nuôi đã đóng trước đó.",
      archivedEmpty: "Chưa có hàng nuôi đã lưu trữ",
      archivedEmptyDescription: "Các hàng nuôi đã đóng sẽ xuất hiện tại đây.",
      archivedLoadFailed: "Không thể tải danh sách hàng nuôi đã lưu trữ.",

      // Reactivate row
      reactivateTitle: "Kích hoạt lại hàng nuôi",
      reactivateDescription:
        "Hàng nuôi này sẽ hoạt động trở lại và xuất hiện trong danh sách hàng đang hoạt động.",
      reactivateWarning: "Trạng thái của các hộp hiện có không thay đổi.",
      reactivateFailed: "Không thể kích hoạt lại hàng nuôi.",
      reactivateParentFirst: "Hãy kích hoạt lại khu vực nuôi cha trước.",
      parentMustBeActive:
        "Khu vực nuôi cha phải hoạt động trước khi kích hoạt lại hàng này.",
    },

    // ============================================
    // FARM BOXES - VIETNAMESE
    // ============================================

    farmBoxes: {
      // Overview
      category: "HỘP NUÔI",
      inventory: "Danh sách hộp nuôi",
      qrColumn: "QR hộp",
      viewQr: "Xem QR",
      downloadQr: "Tải ảnh PNG",
      loadingQr: "Đang tải QR…",
      qrError: "Không tải được ảnh QR.",
      retryQr: "Thử lại",
      inventoryAria: "Danh sách quản lý hộp nuôi",
      boxesInside: "Các hộp nuôi trong {row}.",
      selectRowBeforeCreate: "Chọn hàng nuôi để xem và tạo hộp nuôi.",

      // Search
      search: "Tìm hộp nuôi",
      searchPlaceholder: "Tìm kiếm hộp nuôi...",

      // Actions
      newBox: "Thêm hộp nuôi",
      createBox: "Tạo hộp nuôi",
      editBox: "Chỉnh sửa hộp nuôi",
      createFirst: "Tạo hộp nuôi đầu tiên",

      // Capacity
      selectRowFirst: "Vui lòng chọn hàng nuôi trước",
      capacityReached: "Hàng nuôi đã đạt sức chứa tối đa",

      // Select row
      selectRow: "Chọn hàng nuôi",
      selectRowDescription:
        "Mỗi hộp phải thuộc một hàng nuôi. Hãy chọn hàng nuôi phía trên trước khi quản lý hộp.",

      // Empty state
      emptyTitle: "Chưa có hộp nuôi",
      emptyDescription: "Tạo hộp nuôi đầu tiên cho hàng này.",
      noSearchResults: "Không tìm thấy hộp phù hợp",
      searchSuggestion: "Hãy thử mã hộp, trạng thái hoặc mã thẻ cua khác.",

      // Table
      crabTag: "Mã thẻ cua",
      boxColumn: "Hộp nuôi",
      rowColumn: "Hàng nuôi",

      // Validation
      codeRequired: "Vui lòng nhập mã hộp.",
      rowRequired: "Vui lòng chọn một hàng nuôi.",

      // Box form
      currentStatus: "Trạng thái hộp hiện tại",
      editDescription: "Cập nhật thông tin và trạng thái quản lý của hộp.",
      createDescription: "Tạo hộp trống mới trong hàng nuôi đã chọn.",
      createNotice: "Một hộp trống mới sẽ được tạo trong hàng nuôi đã chọn.",

      // API errors
      updateFailed: "Không thể cập nhật hộp nuôi.",
      createFailed: "Không thể tạo hộp nuôi.",

      // Clear box
      clearBox: "Làm trống hộp",
      clearDescription:
        "Hộp vẫn được giữ trong hệ thống và được đặt lại về trạng thái trống.",
      clearWarning:
        "Chỉ làm trống sau khi cua trong hộp đã được chuyển đi hoặc thu hoạch.",
      containsCrab:
        "Hộp này vẫn còn cua. Hãy chuyển hoặc thu hoạch cua trước khi làm trống.",
      alreadyEmpty: "Hộp đã ở trạng thái trống.",
      clearFailed: "Không thể làm trống hộp.",
    },
  },
};
