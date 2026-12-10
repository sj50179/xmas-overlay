import Carbon
import Cocoa
import WebKit

@MainActor
final class OverlayPanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

@MainActor
final class UnlockCornerPanel: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

@MainActor
final class DragBarView: NSView {
    var onFrameCommitted: (() -> Void)?

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .openHand)
    }

    override func mouseDown(with event: NSEvent) {
        NSCursor.closedHand.push()
        window?.performDrag(with: event)
        NSCursor.pop()
        onFrameCommitted?()
    }
}

@MainActor
final class ResizeGripView: NSView {
    var onFrameCommitted: (() -> Void)?
    private var initialMouseLocation: NSPoint = .zero
    private var initialFrame: NSRect = .zero

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .crosshair)
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }
        ctx.setStrokeColor(NSColor(calibratedWhite: 0.9, alpha: 0.7).cgColor)
        ctx.setLineWidth(1.5)
        for i in 0..<3 {
            let offset = CGFloat(i) * 4.0 + 4.0
            ctx.move(to: CGPoint(x: bounds.width - offset, y: 3))
            ctx.addLine(to: CGPoint(x: bounds.width - 3, y: offset))
        }
        ctx.strokePath()
    }

    override func mouseDown(with event: NSEvent) {
        guard let win = window else { return }
        initialMouseLocation = NSEvent.mouseLocation
        initialFrame = win.frame
    }

    override func mouseDragged(with event: NSEvent) {
        guard let win = window else { return }
        let current = NSEvent.mouseLocation
        let dx = current.x - initialMouseLocation.x
        let dy = current.y - initialMouseLocation.y

        let screenFrame = (win.screen ?? NSScreen.main)?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 3840, height: 2160)
        let maxWidth = screenFrame.width
        let maxHeight = min(600, screenFrame.height * 0.65)

        let newWidth = min(maxWidth, max(360, initialFrame.width + dx))
        let newHeight = min(maxHeight, max(110, initialFrame.height - dy))
        let newY = initialFrame.maxY - newHeight
        let newX = max(screenFrame.minX, min(initialFrame.origin.x, screenFrame.maxX - newWidth))

        let updated = NSRect(
            x: newX,
            y: newY,
            width: newWidth,
            height: newHeight
        )
        win.setFrame(updated, display: true)
    }

    override func mouseUp(with event: NSEvent) {
        onFrameCommitted?()
    }
}

@MainActor
final class UnlockPillView: NSView {
    var onUnlock: (() -> Void)?
    private var trackingArea: NSTrackingArea?
    private var isHovered = false

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        toolTip = "클릭해서 잠금 해제 (또는 우클릭 / ⌥⌘X)"
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let existing = trackingArea {
            removeTrackingArea(existing)
        }
        let area = NSTrackingArea(
            rect: bounds,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(area)
        trackingArea = area
    }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .pointingHand)
    }

    override func mouseEntered(with event: NSEvent) {
        isHovered = true
        window?.animator().alphaValue = 1.0
        needsDisplay = true
    }

    override func mouseExited(with event: NSEvent) {
        isHovered = false
        window?.animator().alphaValue = 0.48
        needsDisplay = true
    }

    override func mouseDown(with event: NSEvent) {
        onUnlock?()
    }

    override func rightMouseDown(with event: NSEvent) {
        onUnlock?()
    }

    override func draw(_ dirtyRect: NSRect) {
        super.draw(dirtyRect)
        let circleRect = bounds.insetBy(dx: 1.5, dy: 1.5)
        let path = NSBezierPath(ovalIn: circleRect)

        NSColor(calibratedRed: 0.10, green: 0.13, blue: 0.19, alpha: isHovered ? 0.94 : 0.82).setFill()
        path.fill()

        NSColor(calibratedWhite: 0.9, alpha: isHovered ? 0.85 : 0.5).setStroke()
        path.lineWidth = 1.2
        path.stroke()

        if let sym = NSImage(systemSymbolName: "lock.open.fill", accessibilityDescription: "잠금 해제") {
            let cfg = NSImage.SymbolConfiguration(pointSize: 12, weight: .semibold)
            let configured = sym.withSymbolConfiguration(cfg) ?? sym
            configured.isTemplate = true
            let size = configured.size
            let drawRect = NSRect(
                x: (bounds.width - size.width) * 0.5,
                y: (bounds.height - size.height) * 0.5,
                width: size.width,
                height: size.height
            )
            NSColor.white.set()
            configured.draw(in: drawRect, from: .zero, operation: .sourceOver, fraction: 1.0)
        } else {
            let attrs: [NSAttributedString.Key: Any] = [
                .font: NSFont.systemFont(ofSize: 12),
                .foregroundColor: NSColor.white,
            ]
            let str = NSAttributedString(string: "🔓", attributes: attrs)
            let s = str.size()
            str.draw(at: NSPoint(x: (bounds.width - s.width) * 0.5, y: (bounds.height - s.height) * 0.5))
        }
    }
}

private func agyXmasHotKeyHandler(
    _ nextHandler: EventHandlerCallRef?,
    _ event: EventRef?,
    _ userData: UnsafeMutableRawPointer?
) -> OSStatus {
    guard let userData else { return OSStatus(eventNotHandledErr) }
    let delegate = Unmanaged<AppDelegate>.fromOpaque(userData).takeUnretainedValue()
    Task { @MainActor in
        delegate.toggleLockFromHotKey()
    }
    return noErr
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    private var panel: OverlayPanel!
    private var unlockPanel: UnlockCornerPanel!
    private var webView: WKWebView!
    private var dragBar: DragBarView!
    private var resizeGrip: ResizeGripView!
    private var statusItem: NSStatusItem!

    private var hotKeyRef: EventHotKeyRef?
    private var eventHandlerRef: EventHandlerRef?
    private var globalRightClickMonitor: Any?
    private var globalLeftClickMonitor: Any?
    private var localRightClickMonitor: Any?

    private var isLocked = false
    private var isHiddenByUser = false
    private var onlyWhenAntigravityActive = false
    private var currentSnowIntensity = "normal"
    private var currentTimeOfDay = "night"
    private var currentShowTree = true

    private let frameDefaultsKey = "overlayFrameV1"
    private let onlyAgDefaultsKey = "onlyWhenAntigravityActiveV1"

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        onlyWhenAntigravityActive = UserDefaults.standard.bool(forKey: onlyAgDefaultsKey)

        setupPanelAndWebView()
        setupUnlockCornerPanel()
        setupStatusBar()
        setupWorkspaceObserver()
        setupGlobalHotKey()
        setupRightClickMonitors()
        loadHtml()

        panel.orderFrontRegardless()
        updatePanelVisibility()
    }

    func applicationWillTerminate(_ notification: Notification) {
        if let hotKeyRef {
            UnregisterEventHotKey(hotKeyRef)
            self.hotKeyRef = nil
        }
        if let eventHandlerRef {
            RemoveEventHandler(eventHandlerRef)
            self.eventHandlerRef = nil
        }
        if let monitor = globalRightClickMonitor {
            NSEvent.removeMonitor(monitor)
            globalRightClickMonitor = nil
        }
        if let monitor = globalLeftClickMonitor {
            NSEvent.removeMonitor(monitor)
            globalLeftClickMonitor = nil
        }
        if let monitor = localRightClickMonitor {
            NSEvent.removeMonitor(monitor)
            localRightClickMonitor = nil
        }
    }

    private func defaultFrame() -> NSRect {
        let visible = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let width: CGFloat = min(760, max(480, visible.width * 0.5))
        let height: CGFloat = 172
        let x = visible.midX - width * 0.5
        let y = visible.minY + 140
        return NSRect(x: x, y: y, width: width, height: height)
    }

    private func loadSavedFrame() -> NSRect {
        if let raw = UserDefaults.standard.string(forKey: frameDefaultsKey) {
            let parsed = NSRectFromString(raw)
            if parsed.width >= 360 && parsed.height >= 110 {
                let isVisibleOnAnyScreen = NSScreen.screens.contains { screen in
                    let inter = screen.visibleFrame.intersection(parsed)
                    return inter.width >= 100 && inter.height >= 60
                }
                if isVisibleOnAnyScreen {
                    return parsed
                }
            }
        }
        return defaultFrame()
    }

    private func saveCurrentFrame() {
        let str = NSStringFromRect(panel.frame)
        UserDefaults.standard.set(str, forKey: frameDefaultsKey)
        syncUnlockCorner()
    }

    private func setupPanelAndWebView() {
        let frame = loadSavedFrame()
        panel = OverlayPanel(
            contentRect: frame,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        panel.ignoresMouseEvents = false

        let content = NSView(frame: NSRect(origin: .zero, size: frame.size))
        content.wantsLayer = true
        content.layer?.backgroundColor = NSColor.clear.cgColor
        panel.contentView = content

        let userContent = WKUserContentController()
        userContent.add(self, name: "overlay")
        let initScript = WKUserScript(
            source: "window.__AGY_XMAS_OVERLAY__ = true; window.__AGY_XMAS_EDIT_MODE__ = true;",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        userContent.addUserScript(initScript)

        let config = WKWebViewConfiguration()
        config.userContentController = userContent
        config.mediaTypesRequiringUserActionForPlayback = []

        webView = WKWebView(frame: content.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        content.addSubview(webView)

        dragBar = DragBarView(
            frame: NSRect(x: 34, y: content.bounds.height - 34, width: 290, height: 34)
        )
        dragBar.autoresizingMask = [.minYMargin]
        dragBar.onFrameCommitted = { [weak self] in
            self?.saveCurrentFrame()
        }
        content.addSubview(dragBar)

        resizeGrip = ResizeGripView(
            frame: NSRect(x: content.bounds.width - 20, y: 0, width: 20, height: 20)
        )
        resizeGrip.autoresizingMask = [.minXMargin]
        resizeGrip.onFrameCommitted = { [weak self] in
            self?.saveCurrentFrame()
        }
        content.addSubview(resizeGrip)
    }

    private func setupUnlockCornerPanel() {
        unlockPanel = UnlockCornerPanel(
            contentRect: NSRect(x: 0, y: 0, width: 28, height: 28),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        unlockPanel.isOpaque = false
        unlockPanel.backgroundColor = .clear
        unlockPanel.hasShadow = false
        unlockPanel.level = NSWindow.Level(rawValue: NSWindow.Level.floating.rawValue + 1)
        unlockPanel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        unlockPanel.ignoresMouseEvents = false
        unlockPanel.alphaValue = 0.48

        let pill = UnlockPillView(frame: NSRect(x: 0, y: 0, width: 28, height: 28))
        pill.onUnlock = { [weak self] in
            self?.setLocked(false)
        }
        unlockPanel.contentView = pill
        unlockPanel.orderOut(nil)
    }

    private func setupGlobalHotKey() {
        var eventSpec = EventTypeSpec(
            eventClass: OSType(kEventClassKeyboard),
            eventKind: UInt32(kEventHotKeyPressed)
        )
        let selfPtr = Unmanaged.passUnretained(self).toOpaque()
        let installStatus = InstallEventHandler(
            GetApplicationEventTarget(),
            agyXmasHotKeyHandler,
            1,
            &eventSpec,
            selfPtr,
            &eventHandlerRef
        )
        guard installStatus == noErr else { return }

        // Signature "AGXM" = 0x4147584D
        let hotKeyID = EventHotKeyID(signature: 0x4147584D, id: 1)
        RegisterEventHotKey(
            UInt32(kVK_ANSI_X),
            UInt32(optionKey | cmdKey),
            hotKeyID,
            GetApplicationEventTarget(),
            0,
            &hotKeyRef
        )
    }

    private func setupRightClickMonitors() {
        globalRightClickMonitor = NSEvent.addGlobalMonitorForEvents(matching: .rightMouseDown) { [weak self] _ in
            Task { @MainActor [weak self] in
                self?.handleGlobalRightClick()
            }
        }

        globalLeftClickMonitor = NSEvent.addGlobalMonitorForEvents(matching: .leftMouseDown) { [weak self] _ in
            Task { @MainActor [weak self] in
                self?.handleGlobalLeftClick()
            }
        }

        localRightClickMonitor = NSEvent.addLocalMonitorForEvents(matching: .rightMouseDown) { [weak self] event in
            let consumed = MainActor.assumeIsolated { () -> Bool in
                guard let self,
                      !self.isLocked,
                      let eventWindow = event.window,
                      eventWindow === self.panel,
                      let content = self.panel.contentView else {
                    return false
                }
                let menu = self.buildControlMenu()
                NSMenu.popUpContextMenu(menu, with: event, for: content)
                return true
            }
            return consumed ? nil : event
        }
    }

    private func handleGlobalRightClick() {
        guard isLocked && shouldShowOverlay() else { return }
        let loc = NSEvent.mouseLocation
        guard panel.frame.insetBy(dx: -10, dy: -10).contains(loc) else { return }
        setLocked(false)
        NSApp.activate(ignoringOtherApps: true)
        panel.makeKeyAndOrderFront(nil)
    }

    private func handleGlobalLeftClick() {
        guard isLocked && shouldShowOverlay() else { return }
        let loc = NSEvent.mouseLocation
        if unlockPanel.isVisible && unlockPanel.frame.contains(loc) { return }
        let f = panel.frame
        guard f.width > 0 && f.height > 0 && f.contains(loc) else { return }
        let xRatio = (loc.x - f.minX) / f.width
        let yRatio = 1.0 - ((loc.y - f.minY) / f.height)
        webView.evaluateJavaScript(
            String(format: "window.__agyXmasOverlay?.handleGlobalClick(%.4f, %.4f);", xRatio, yRatio),
            completionHandler: nil
        )
    }

    private func loadHtml() {
        if let bundleUrl = Bundle.main.url(forResource: "snow-village", withExtension: "html") {
            webView.loadFileURL(bundleUrl, allowingReadAccessTo: bundleUrl.deletingLastPathComponent())
            return
        }
        let fallback = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
            .appendingPathComponent("dist/snow-village.html")
        if FileManager.default.fileExists(atPath: fallback.path) {
            webView.loadFileURL(fallback, allowingReadAccessTo: fallback.deletingLastPathComponent())
        }
    }

    private func buildControlMenu() -> NSMenu {
        let menu = NSMenu()

        let lockItem = NSMenuItem(
            title: isLocked
                ? "✋ 위치 이동·편집 모드 [우클릭 / ⌥⌘X]"
                : "🔒 잠금 모드 (클릭 투과) [우클릭 해제 / ⌥⌘X]",
            action: #selector(toggleLockMode),
            keyEquivalent: ""
        )
        lockItem.target = self
        menu.addItem(lockItem)

        let visItem = NSMenuItem(
            title: isHiddenByUser ? "👁️ 오버레이 보이기" : "👁️ 오버레이 숨기기",
            action: #selector(toggleHidden),
            keyEquivalent: "h"
        )
        visItem.target = self
        menu.addItem(visItem)

        let agOnlyItem = NSMenuItem(
            title: "🎯 Antigravity 활성 시에만 표시",
            action: #selector(toggleAntigravityOnly),
            keyEquivalent: ""
        )
        agOnlyItem.target = self
        agOnlyItem.state = onlyWhenAntigravityActive ? .on : .off
        menu.addItem(agOnlyItem)

        menu.addItem(.separator())

        let events: [(String, String)] = [
            ("⛄ 눈사람 만들기", "snowman"),
            ("❄️ 눈싸움 시작", "snowball_fight"),
            ("🛷 썰매 출발", "sled"),
            ("🐶 강아지 뛰놀기", "dog_zoomies"),
        ]
        for (title, ev) in events {
            let item = NSMenuItem(title: title, action: #selector(triggerEventFromMenu(_:)), keyEquivalent: "")
            item.representedObject = ev
            item.target = self
            menu.addItem(item)
        }

        menu.addItem(.separator())

        let snowOptions: [(String, String)] = [
            ("🌨️ 잔잔한 눈", "light"),
            ("🌨️ 보통 눈", "normal"),
            ("🌨️ 폭설", "blizzard"),
        ]
        for (title, level) in snowOptions {
            let item = NSMenuItem(title: title, action: #selector(selectSnowIntensity(_:)), keyEquivalent: "")
            item.representedObject = level
            item.target = self
            item.state = currentSnowIntensity == level ? .on : .off
            menu.addItem(item)
        }

        let timeItem = NSMenuItem(
            title: currentTimeOfDay == "day" ? "🌙 밤 모드로 전환" : "☀️ 낮 모드로 전환",
            action: #selector(toggleTimeOfDayFromMenu),
            keyEquivalent: ""
        )
        timeItem.target = self
        menu.addItem(timeItem)

        let treeItem = NSMenuItem(title: "🎄 크리스마스 트리 표시", action: #selector(toggleTreeFromMenu), keyEquivalent: "")
        treeItem.target = self
        treeItem.state = currentShowTree ? .on : .off
        menu.addItem(treeItem)

        menu.addItem(.separator())

        let fullWidthItem = NSMenuItem(title: "↔️ 화면 최대 너비로 맞추기", action: #selector(expandToFullWidth), keyEquivalent: "")
        fullWidthItem.target = self
        menu.addItem(fullWidthItem)

        let resetItem = NSMenuItem(title: "📐 기본 위치/크기로 초기화", action: #selector(resetFrame), keyEquivalent: "")
        resetItem.target = self
        menu.addItem(resetItem)

        let quitItem = NSMenuItem(title: "종료", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)

        return menu
    }

    private func setupStatusBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let btn = statusItem.button {
            btn.title = "☃"
            btn.toolTip = "Agy Xmas — Snow Village (우클릭 / ⌥⌘X 잠금·해제)"
        }
        statusItem.menu = buildControlMenu()
    }

    private func syncMenuStates() {
        statusItem?.menu = buildControlMenu()
    }

    private func setupWorkspaceObserver() {
        NSWorkspace.shared.notificationCenter.addObserver(
            self,
            selector: #selector(activeAppDidChange),
            name: NSWorkspace.didActivateApplicationNotification,
            object: nil
        )
    }

    @objc private func activeAppDidChange() {
        updatePanelVisibility()
    }

    private func isAntigravityFrontmost() -> Bool {
        guard let front = NSWorkspace.shared.frontmostApplication else { return false }
        let name = (front.localizedName ?? "").lowercased()
        let bundleId = (front.bundleIdentifier ?? "").lowercased()
        return name.contains("antigravity") || bundleId.contains("antigravity")
    }

    private func shouldShowOverlay() -> Bool {
        if isHiddenByUser { return false }
        if onlyWhenAntigravityActive && !isAntigravityFrontmost() { return false }
        return true
    }

    private func updatePanelVisibility() {
        if shouldShowOverlay() {
            panel.orderFrontRegardless()
        } else {
            panel.orderOut(nil)
        }
        syncUnlockCorner()
    }

    private func syncUnlockCorner() {
        guard isLocked && shouldShowOverlay() else {
            unlockPanel?.orderOut(nil)
            return
        }
        let origin = NSPoint(x: panel.frame.maxX - 30, y: panel.frame.minY + 4)
        unlockPanel.setFrameOrigin(origin)
        unlockPanel.alphaValue = 0.48
        unlockPanel.orderFrontRegardless()
        unlockPanel.order(.above, relativeTo: panel.windowNumber)
    }

    func toggleLockFromHotKey() {
        toggleLockMode()
    }

    private func setLocked(_ locked: Bool) {
        isLocked = locked
        panel.ignoresMouseEvents = locked
        dragBar.isHidden = locked
        resizeGrip.isHidden = locked
        let editFlag = locked ? "false" : "true"
        webView.evaluateJavaScript("window.__agyXmasOverlay?.setEditMode(\(editFlag));", completionHandler: nil)
        syncUnlockCorner()
        syncMenuStates()
    }

    @objc private func toggleLockMode() {
        if isHiddenByUser {
            isHiddenByUser = false
            updatePanelVisibility()
        }
        setLocked(!isLocked)
    }

    @objc private func toggleHidden() {
        isHiddenByUser.toggle()
        updatePanelVisibility()
        syncMenuStates()
    }

    @objc private func toggleAntigravityOnly() {
        onlyWhenAntigravityActive.toggle()
        UserDefaults.standard.set(onlyWhenAntigravityActive, forKey: onlyAgDefaultsKey)
        updatePanelVisibility()
        syncMenuStates()
    }

    @objc private func triggerEventFromMenu(_ sender: NSMenuItem) {
        guard let ev = sender.representedObject as? String else { return }
        webView.evaluateJavaScript("window.__agyXmasOverlay?.triggerEvent('\(ev)');", completionHandler: nil)
    }

    @objc private func selectSnowIntensity(_ sender: NSMenuItem) {
        guard let level = sender.representedObject as? String else { return }
        currentSnowIntensity = level
        webView.evaluateJavaScript("window.__agyXmasOverlay?.setSnowIntensity('\(level)');", completionHandler: nil)
        syncMenuStates()
    }

    @objc private func toggleTimeOfDayFromMenu() {
        webView.evaluateJavaScript("window.__agyXmasOverlay?.toggleTimeOfDay();", completionHandler: nil)
    }

    @objc private func toggleTreeFromMenu() {
        webView.evaluateJavaScript("window.__agyXmasOverlay?.toggleTree();", completionHandler: nil)
    }

    @objc private func expandToFullWidth() {
        let visible = (panel.screen ?? NSScreen.main)?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let current = panel.frame
        let updated = NSRect(
            x: visible.minX,
            y: current.origin.y,
            width: visible.width,
            height: current.height
        )
        panel.setFrame(updated, display: true)
        saveCurrentFrame()
        if isHiddenByUser {
            isHiddenByUser = false
            updatePanelVisibility()
        }
    }

    @objc private func resetFrame() {
        let frame = defaultFrame()
        panel.setFrame(frame, display: true)
        saveCurrentFrame()
        if isHiddenByUser {
            isHiddenByUser = false
            updatePanelVisibility()
        }
        setLocked(false)
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }

    nonisolated func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        MainActor.assumeIsolated {
            let editFlag = isLocked ? "false" : "true"
            webView.evaluateJavaScript("window.__agyXmasOverlay?.setEditMode(\(editFlag));", completionHandler: nil)
        }
    }

    nonisolated func userContentController(
        _ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        MainActor.assumeIsolated {
            guard let dict = message.body as? [String: Any],
                  let action = dict["action"] as? String else {
                return
            }
            if action == "lock" {
                setLocked(true)
            } else if action == "quit" {
                NSApp.terminate(nil)
            } else if action == "stateChanged",
                      let state = dict["state"] as? [String: Any] {
                if let intensity = state["snowIntensity"] as? String {
                    currentSnowIntensity = intensity
                }
                if let timeOfDay = state["timeOfDay"] as? String {
                    currentTimeOfDay = timeOfDay
                }
                if let showTree = state["showTree"] as? Bool {
                    currentShowTree = showTree
                }
                syncMenuStates()
            }
        }
    }
}

MainActor.assumeIsolated {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.run()
}
