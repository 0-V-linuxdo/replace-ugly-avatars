// ==UserScript==
// @name                 Replace Ugly Avatars Plus - [20260613] v1.0.0
// @name:zh-CN           赐你个头像吧 Plus - [20260613] v1.0.0
// @description          🖼️ Replace avatars on V2EX/linux.do/Discord/Telegram with random or custom images, manage per-user overrides, and preview original avatar for 3 seconds with one click before auto-restore.
// @description:zh-CN    🖼️ 在 V2EX/linux.do/Discord/Telegram 自动或手动替换头像，支持随机风格与自定义图片、按用户管理记录，并支持一键预览原头像 3 秒后自动恢复。
// @namespace            https://github.com/0-V-linuxdo/replace-ugly-avatars
// @version              [20260613] v1.0.0
// @update-log           [20260613] v1.0.0 - Restored the GM_addElement helper signature and fallback attribute handling so settings, style injection, and avatar hover controls render correctly in Tabbit/Violentmonkey.
// @license              MIT
// @match                https://*.discord.com/*
// @match                https://web.telegram.org/*
// @match                https://*.v2ex.com/*
// @match                https://*.v2ex.co/*
// @match                https://linux.do/*
// @match                https://meta.appinn.net/*
// @match                https://v2hot.pipecraft.net/*
// @run-at               document-start
// @grant                GM.info
// @grant                GM.addValueChangeListener
// @grant                GM.getValue
// @grant                GM.setValue
// @grant                GM.deleteValue
// @grant                GM.listValues
// @grant                GM_addValueChangeListener
// @grant                GM_removeValueChangeListener
// @grant                GM_addElement
// @grant                GM.registerMenuCommand
// @grant                GM.xmlHttpRequest
// @icon                 data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%2328a745' viewBox='0 0 16 16'%3E%3Cpath d='M8 1.5a3.5 3.5 0 1 0 2.65 1.21l-.77.63A2.5 2.5 0 1 1 8 2.5v1.5L10.5 2 8 .5v1z'/%3E%3Cpath d='M14 13c0 1-1 1-1 1H3s-1 0-1-1 1-4 6-4 6 3 6 4zm-1-.004c-.001-.246-.154-.986-.832-1.664C11.516 10.68 10.289 10 8 10c-2.29 0-3.516.68-4.168 1.332-.678.678-.83 1.418-.832 1.664h10z'/%3E%3C/svg%3E
// ==/UserScript==

// ================================================
// 原脚本信息：
// 名称：Replace Ugly Avatars
// 作者：Pipecraft
// 链接：https://github.com/utags/replace-ugly-avatars#readme
// 版本：0.6.4
// ================================================

;(() => {
  "use strict"
  var __defProp = Object.defineProperty
  var __getOwnPropSymbols = Object.getOwnPropertySymbols
  var __hasOwnProp = Object.prototype.hasOwnProperty
  var __propIsEnum = Object.prototype.propertyIsEnumerable
  var __defNormalProp = (obj, key, value) =>
    key in obj
      ? __defProp(obj, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value,
        })
      : (obj[key] = value)
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop)) __defNormalProp(a, prop, b[prop])
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop)) __defNormalProp(a, prop, b[prop])
      }
    return a
  }

  /**
   * ========== [ Utilities & Polyfills ] =============
   */
  function deepEqual(a, b) {
    if (a === b) {
      return true
    }
    if (
      typeof a !== "object" ||
      a === null ||
      typeof b !== "object" ||
      b === null
    ) {
      return false
    }
    if (Array.isArray(a) !== Array.isArray(b)) {
      return false
    }
    if (Array.isArray(a)) {
      if (a.length !== b.length) {
        return false
      }
      for (let i3 = 0; i3 < a.length; i3++) {
        if (!deepEqual(a[i3], b[i3])) {
          return false
        }
      }
      return true
    }
    const keysA = Object.keys(a)
    const keysB = Object.keys(b)
    if (keysA.length !== keysB.length) {
      return false
    }
    for (const key of keysA) {
      if (
        !Object.prototype.hasOwnProperty.call(b, key) ||
        !deepEqual(a[key], b[key])
      ) {
        return false
      }
    }
    return true
  }
  var valueChangeListeners = /* @__PURE__ */ new Map()
  var valueChangeListenerIdCounter = 0
  var valueChangeBroadcastChannel = new BroadcastChannel(
    "gm_value_change_channel"
  )
  var lastKnownValues = /* @__PURE__ */ new Map()
  var pollingIntervalId = null
  var pollingEnabled = false
  function startPolling() {
    if (pollingIntervalId || isNativeListenerSupported() || !pollingEnabled)
      return
    pollingIntervalId = setInterval(async () => {
      const keys = new Set(
        Array.from(valueChangeListeners.values()).map((l) => l.key)
      )
      for (const key of keys) {
        const newValue = await getValue(key)
        if (!lastKnownValues.has(key)) {
          lastKnownValues.set(key, newValue)
          continue
        }
        const oldValue = lastKnownValues.get(key)
        if (!deepEqual(oldValue, newValue)) {
          lastKnownValues.set(key, newValue)
          triggerValueChangeListeners(key, oldValue, newValue, true)
          valueChangeBroadcastChannel.postMessage({ key, oldValue, newValue })
        }
      }
    }, 1500)
  }
  var getScriptHandler = () => {
    if (typeof GM !== "undefined" && GM.info) {
      return GM.info.scriptHandler || ""
    }
    return ""
  }
  var scriptHandler = getScriptHandler().toLowerCase()
  var isIgnoredHandler =
    scriptHandler === "tamp" || scriptHandler.includes("stay")
  var shouldCloneValue = () =>
    scriptHandler === "tamp" || scriptHandler.includes("stay")
  var isNativeListenerSupported = () =>
    !isIgnoredHandler &&
    typeof GM !== "undefined" &&
    typeof GM.addValueChangeListener === "function"
  function triggerValueChangeListeners(key, oldValue, newValue, remote) {
    const list = Array.from(valueChangeListeners.values()).filter(
      (l) => l.key === key
    )
    for (const l of list) {
      l.callback(key, oldValue, newValue, remote)
    }
  }
  valueChangeBroadcastChannel.addEventListener("message", (event) => {
    const { key, oldValue, newValue } = event.data
    if (shouldCloneValue()) {
      void setValue(key, newValue)
    } else {
      lastKnownValues.set(key, newValue)
      triggerValueChangeListeners(key, oldValue, newValue, true)
    }
  })
  async function getValue(key, defaultValue) {
    if (typeof GM !== "undefined" && typeof GM.getValue === "function") {
      try {
        const value = await GM.getValue(key, defaultValue)
        if (value && typeof value === "object" && shouldCloneValue()) {
          return JSON.parse(JSON.stringify(value))
        }
        return value
      } catch (error) {
        console.warn("GM.getValue failed", error)
      }
    }
    return defaultValue
  }
  async function updateValue(key, newValue, updater) {
    let oldValue
    if (!isNativeListenerSupported()) {
      oldValue = await getValue(key)
    }
    await updater()
    if (!isNativeListenerSupported()) {
      if (deepEqual(oldValue, newValue)) {
        return
      }
      lastKnownValues.set(key, newValue)
      triggerValueChangeListeners(key, oldValue, newValue, false)
      valueChangeBroadcastChannel.postMessage({ key, oldValue, newValue })
    }
  }
  async function setValue(key, value) {
    await updateValue(key, value, async () => {
      if (typeof GM !== "undefined") {
        if (value === void 0 || value === null) {
          if (typeof GM.deleteValue === "function") {
            await GM.deleteValue(key)
          }
        } else if (typeof GM.setValue === "function") {
          await GM.setValue(key, value)
        }
      }
    })
  }
  async function deleteValue(key) {
    await updateValue(key, void 0, async () => {
      if (typeof GM !== "undefined" && typeof GM.deleteValue === "function") {
        await GM.deleteValue(key)
      }
    })
  }
  async function addValueChangeListener(key, callback) {
    if (
      isNativeListenerSupported() &&
      typeof GM !== "undefined" &&
      typeof GM.addValueChangeListener === "function"
    ) {
      return GM.addValueChangeListener(key, callback)
    }
    const id = ++valueChangeListenerIdCounter
    valueChangeListeners.set(id, { key, callback })
    if (!lastKnownValues.has(key)) {
      void getValue(key).then((v) => {
        lastKnownValues.set(key, v)
      })
    }
    startPolling()
    return id
  }
  function safeJsonParse(jsonString, defaultValue) {
    if (jsonString === void 0 || jsonString === null) {
      return defaultValue
    }
    try {
      return JSON.parse(jsonString)
    } catch (e) {
      return defaultValue
    }
  }
  function safeJsonParseWithFallback(jsonString) {
    if (jsonString === void 0) {
      return void 0
    }
    if (jsonString === null) {
      return null
    }
    try {
      return JSON.parse(jsonString)
    } catch (e) {
      return jsonString
    }
  }
  async function getValue2(key, defaultValue) {
    const val = await getValue(key)
    return safeJsonParse(val, defaultValue)
  }
  async function setValue2(key, value) {
    await setValue(
      key,
      value === void 0 || value === null ? void 0 : JSON.stringify(value)
    )
  }
  async function addValueChangeListener2(key, func) {
    return addValueChangeListener(key, (k, oldVal, newVal, remote) => {
      const parsedOld = safeJsonParseWithFallback(oldVal)
      const parsedNew = safeJsonParseWithFallback(newVal)
      func(k, parsedOld, parsedNew, remote)
    })
  }

  var storageKeyRegistry = "rua:storage_keys"
  var globalAvatarUserMapKey = "avatar:global:user_map"
  var globalAvatarIndexKey = "avatar:global:avatar_index"
  async function registerStorageKey(key) {
    if (!key || key === storageKeyRegistry) return
    try {
      const existing = await getValue2(storageKeyRegistry, [])
      const list = Array.isArray(existing) ? existing : []
      if (!list.includes(key)) {
        list.push(key)
        await setValue2(storageKeyRegistry, list)
      }
    } catch (error) {
      console.warn("registerStorageKey failed", error)
    }
  }
  async function listAllStorageKeys() {
    let keys = []
    if (typeof GM !== "undefined" && typeof GM.listValues === "function") {
      try {
        const values = await GM.listValues()
        if (Array.isArray(values)) keys = values.slice()
      } catch (error) {
        console.warn("GM.listValues failed", error)
      }
    }
    if (!Array.isArray(keys) || keys.length === 0) {
      const existing = await getValue2(storageKeyRegistry, [])
      keys = Array.isArray(existing) ? existing.slice() : []
    }
    const mustInclude = [
      storageKeyRegistry,
      globalAvatarUserMapKey,
      globalAvatarIndexKey,
      storageKey,
      storageKey2,
      storageKey3,
      storageKey4,
      storageKey5,
      storageKey6,
    ]
    for (const key of mustInclude) {
      if (key && !keys.includes(key)) keys.push(key)
    }
    return keys
  }

  var doc = document
  var win = globalThis
  if (typeof String.prototype.replaceAll !== "function") {
    String.prototype.replaceAll = String.prototype.replace
  }
  if (typeof Object.hasOwn !== "function") {
    Object.hasOwn = (instance, prop) =>
      Object.prototype.hasOwnProperty.call(instance, prop)
  }

  var $ = (selectors, element) => (element || doc).querySelector(selectors)
  var $$ = (selectors, element) => [...(element || doc).querySelectorAll(selectors)]

  var getRootElement = (type) =>
    type === 1
      ? doc.head || doc.body || doc.documentElement
      : type === 2
      ? doc.body || doc.documentElement
      : doc.documentElement

  var createElement = (tagName, attributes) =>
    setAttributes(doc.createElement(tagName), attributes)

  var addElement = (parentNode, tagName, attributes) => {
    if (typeof parentNode === "string") {
      return addElement(null, parentNode, tagName)
    }
    if (!tagName) {
      return
    }
    if (!parentNode) {
      parentNode = /^(script|link|style|meta)$/.test(tagName)
        ? getRootElement(1)
        : getRootElement(2)
    }
    if (typeof tagName === "string") {
      const element = createElement(tagName, attributes)
      parentNode.append(element)
      return element
    }
    setAttributes(tagName, attributes)
    parentNode.append(tagName)
    return tagName
  }

  var addEventListener = (element, type, listener, options) => {
    if (!element) {
      return
    }
    if (typeof type === "object") {
      for (const type1 in type) {
        if (Object.hasOwn(type, type1)) {
          element.addEventListener(type1, type[type1])
        }
      }
    } else if (typeof type === "string" && typeof listener === "function") {
      element.addEventListener(type, listener, options)
    }
  }
  var removeEventListener = (element, type, listener, options) => {
    if (!element) {
      return
    }
    if (typeof type === "object") {
      for (const type1 in type) {
        if (Object.hasOwn(type, type1)) {
          element.removeEventListener(type1, type[type1])
        }
      }
    } else if (typeof type === "string" && typeof listener === "function") {
      element.removeEventListener(type, listener, options)
    }
  }
  var getAttribute = (element, name) =>
    element ? element.getAttribute(name) : null
  var setAttribute = (element, name, value) =>
    element ? element.setAttribute(name, value) : void 0

  var setAttributes = (element, attributes) => {
    if (element && attributes) {
      for (const name in attributes) {
        if (Object.hasOwn(attributes, name)) {
          const value = attributes[name]
          if (value === void 0) {
            continue
          }
          if (/^(value|textContent|innerText)$/.test(name)) {
            element[name] = value
          } else if (/^(innerHTML)$/.test(name)) {
            element[name] = createHTML(value)
          } else if (name === "style") {
            setStyle(element, value, true)
          } else if (/on\w+/.test(name)) {
            const type = name.slice(2)
            addEventListener(element, type, value)
          } else {
            setAttribute(element, name, value)
          }
        }
      }
    }
    return element
  }

  var addClass = (element, className) => {
    if (!element || !element.classList) {
      return
    }
    element.classList.add(className)
  }
  var removeClass = (element, className) => {
    if (!element || !element.classList) {
      return
    }
    element.classList.remove(className)
  }
  var setStyle = (element, values, overwrite) => {
    if (!element) {
      return
    }
    const style = element.style
    if (typeof values === "string") {
      style.cssText = overwrite ? values : style.cssText + ";" + values
      return
    }
    if (overwrite) {
      style.cssText = ""
    }
    for (const key in values) {
      if (Object.hasOwn(values, key)) {
        style[key] = values[key].replace("!important", "")
      }
    }
  }
  var throttle = (func, interval) => {
    let timeoutId = null
    let lastArgs = null
    const handler = (...args) => {
      lastArgs = args
      if (timeoutId) {
        return
      }
      func.apply(void 0, lastArgs)
      lastArgs = null
      timeoutId = setTimeout(() => {
        timeoutId = null
        if (lastArgs) {
          handler(...lastArgs)
        }
      }, interval)
    }
    return handler
  }

  if (typeof Object.hasOwn !== "function") {
    Object.hasOwn = (instance, prop) =>
      Object.prototype.hasOwnProperty.call(instance, prop)
  }

  var getOffsetPosition = (element, referElement) => {
    const position = { top: 0, left: 0 }
    referElement = referElement || doc.body
    while (element && element !== referElement) {
      position.top += element.offsetTop
      position.left += element.offsetLeft
      element = element.offsetParent
    }
    return position
  }

  var runOnceCache = {}
  var runOnce = async (key, func) => {
    if (Object.hasOwn(runOnceCache, key)) {
      return runOnceCache[key]
    }
    const result = await func()
    if (key) {
      runOnceCache[key] = result
    }
    return result
  }
  var sleep = async (time) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(1)
      }, time)
    })
  }

  var parseInt10 = (number, defaultValue) => {
    if (typeof number === "number" && !Number.isNaN(number)) {
      return number
    }
    if (typeof defaultValue !== "number") {
      defaultValue = Number.NaN
    }
    if (!number) {
      return defaultValue
    }
    const result = Number.parseInt(number, 10)
    return Number.isNaN(result) ? defaultValue : result
  }

  var rootFuncArray = []
  var headFuncArray = []
  var bodyFuncArray = []
  var headBodyObserver
  var startObserveHeadBodyExists = () => {
    if (headBodyObserver) {
      return
    }
    headBodyObserver = new MutationObserver(() => {
      if (doc.head && doc.body) {
        headBodyObserver.disconnect()
      }
      if (doc.documentElement && rootFuncArray.length > 0) {
        for (const func of rootFuncArray) {
          func()
        }
        rootFuncArray.length = 0
      }
      if (doc.head && headFuncArray.length > 0) {
        for (const func of headFuncArray) {
          func()
        }
        headFuncArray.length = 0
      }
      if (doc.body && bodyFuncArray.length > 0) {
        for (const func of bodyFuncArray) {
          func()
        }
        bodyFuncArray.length = 0
      }
    })
    headBodyObserver.observe(doc, {
      childList: true,
      subtree: true,
    })
  }
  var runWhenHeadExists = (func) => {
    if (!doc.head) {
      headFuncArray.push(func)
      startObserveHeadBodyExists()
      return
    }
    func()
  }
  var runWhenDomReady = (func) => {
    if (doc.readyState === "interactive" || doc.readyState === "complete") {
      return func()
    }
    const handler = () => {
      if (doc.readyState === "interactive" || doc.readyState === "complete") {
        func()
        removeEventListener(doc, "readystatechange", handler)
      }
    }
    addEventListener(doc, "readystatechange", handler)
  }
  var escapeHTMLPolicy =
    typeof trustedTypes !== "undefined" &&
    typeof trustedTypes.createPolicy === "function"
      ? trustedTypes.createPolicy("beuEscapePolicy", {
          createHTML: (string) => string,
        })
      : void 0
  var createHTML = (html) => {
    return escapeHTMLPolicy ? escapeHTMLPolicy.createHTML(html) : html
  }

  var addElement2 =
    typeof GM_addElement === "function"
      ? (parentNode, tagName, attributes) => {
          if (typeof parentNode === "string") {
            return addElement2(null, parentNode, tagName)
          }
          if (!tagName) {
            return
          }
          if (!parentNode) {
            parentNode = /^(script|link|style|meta)$/.test(tagName)
              ? getRootElement(1)
              : getRootElement(2)
          }
          if (typeof tagName === "string") {
            const originalAttributes = attributes
            let attributes1
            let attributes2
            if (attributes) {
              const entries1 = []
              const entries2 = []
              for (const entry of Object.entries(attributes)) {
                if (/^(on\w+|innerHTML|class|data-.+)$/.test(entry[0])) {
                  entries2.push(entry)
                } else {
                  entries1.push(entry)
                }
              }
              attributes1 = Object.fromEntries(entries1)
              attributes2 = Object.fromEntries(entries2)
            }
            try {
              const element = GM_addElement(tagName, attributes1 || {})
              if (!element) {
                return addElement(parentNode, tagName, originalAttributes)
              }
              setAttributes(element, attributes2)
              parentNode.append(element)
              return element
            } catch (error) {
              console.error("GM_addElement error:", error)
              return addElement(parentNode, tagName, originalAttributes)
            }
          }
          setAttributes(tagName, attributes)
          parentNode.append(tagName)
          return tagName
        }
      : addElement

  var addStyle = (styleText) =>
    addElement2(null, "style", { textContent: styleText })

  var registerMenuCommand = async (name, callback, options) => {
    if (globalThis.self !== globalThis.top) {
      return 0
    }
    if (typeof GM.registerMenuCommand !== "function") {
      console.warn("Do not support GM.registerMenuCommand!")
      return 0
    }
    try {
      return await GM.registerMenuCommand(name, callback, options)
    } catch (error) {
      if (typeof options === "object") {
        try {
          return await GM.registerMenuCommand(name, callback, options.accessKey)
        } catch (error_) {
          console.error("GM.registerMenuCommand error:", error_)
        }
      } else {
        console.error("GM.registerMenuCommand error:", error)
      }
      return 0
    }
  }

  /**
   * ========== [ Browser Extension Settings Container ] ============
   */
  var availableLocales = ["en"]
  var regexCache = /* @__PURE__ */ new Map()
  function initAvailableLocales(array) {
    availableLocales = array
      .map((locale) => locale.trim().toLowerCase())
      .filter(Boolean)
  }
  function isLocale(locale) {
    return locale ? availableLocales.includes(locale.toLowerCase()) : false
  }
  function extractLocaleFromNavigator() {
    if (typeof navigator === "undefined") {
      return void 0
    }
    const languages = navigator.languages || [navigator.language]
    for (const language of languages) {
      const normalizedLang = language.toLowerCase()
      const baseLang = normalizedLang.split("-")[0]
      if (isLocale(normalizedLang)) {
        return normalizedLang
      }
      if (baseLang && isLocale(baseLang)) {
        return baseLang
      }
    }
    return void 0
  }
  function getParameterRegex(index) {
    const pattern = "\\{".concat(index, "\\}")
    if (!regexCache.has(pattern)) {
      regexCache.set(pattern, new RegExp(pattern, "g"))
    }
    return regexCache.get(pattern)
  }
  function initI18n(messageMaps, language) {
    const validLanguage =
      typeof language === "string" && language.trim() ? language.trim() : void 0
    const targetLanguage = (validLanguage || getPrefferedLocale()).toLowerCase()
    const baseLanguage = targetLanguage.split("-")[0]
    const { mergedMessages } = resolveMessageMaps(
      messageMaps,
      targetLanguage,
      baseLanguage
    )
    return function (key, ...parameters) {
      const text = mergedMessages[key] || key
      return parameters.length > 0 && text !== key
        ? interpolateParameters(text, parameters)
        : text
    }
  }
  function resolveMessageMaps(messageMaps, targetLanguage, baseLanguage) {
    const normalizedMaps = Object.fromEntries(
      Object.entries(messageMaps).map(([locale, messages16]) => [
        locale.toLowerCase(),
        messages16,
      ])
    )
    let mergedMessages = {}
    const englishMessages = normalizedMaps.en || normalizedMaps["en-us"] || {}
    mergedMessages = __spreadValues({}, englishMessages)
    if (
      isLocale(baseLanguage) &&
      normalizedMaps[baseLanguage] &&
      baseLanguage !== "en" &&
      baseLanguage !== "en-us"
    ) {
      mergedMessages = __spreadValues(
        __spreadValues({}, mergedMessages),
        normalizedMaps[baseLanguage]
      )
    }
    if (
      isLocale(targetLanguage) &&
      normalizedMaps[targetLanguage] &&
      targetLanguage !== baseLanguage
    ) {
      mergedMessages = __spreadValues(
        __spreadValues({}, mergedMessages),
        normalizedMaps[targetLanguage]
      )
    }
    return { mergedMessages }
  }
  function interpolateParameters(text, parameters) {
    let result = text
    for (const [i3, parameter] of parameters.entries()) {
      const regex = getParameterRegex(i3 + 1)
      result = result.replace(regex, String(parameter))
    }
    return result
  }
  function getPrefferedLocale() {
    return extractLocaleFromNavigator() || "en"
  }
  var style_default =
    ':host{all:initial;--browser-extension-settings-background-color: #f2f2f7;--browser-extension-settings-text-color: #444444;--browser-extension-settings-link-color: #217dfc;--browser-extension-settings-border-radius: 8px;--browser-extension-settings-group-background-color: #ffffff;--browser-extension-settings-group-separator-color: #cccccc;--darkreader-border--browser-extension-settings-group-background-color: #303436;--darkreader-bg--browser-extension-settings-group-background-color: #303436;--darkreader-bg--browser-extension-settings-group-separator-color: #181a1b;--sb-track-color: #00000000;--sb-thumb-color: #33334480;--sb-size: 2px;--font-family: "helvetica neue", "microsoft yahei", arial, sans-serif}:host .browser_extension_settings_v2_wrapper{position:fixed;top:10px;right:30px;display:none;z-index:2147483647;border-radius:var(--browser-extension-settings-border-radius);-webkit-box-shadow:0px 10px 39px 10px rgba(62,66,66,.22);-moz-box-shadow:0px 10px 39px 10px rgba(62,66,66,.22);box-shadow:0px 10px 39px 10px rgba(62,66,66,.22) !important;display:flex;background-color:var(--browser-extension-settings-background-color);font-family:var(--font-family);border-radius:var(--browser-extension-settings-border-radius)}:host .browser_extension_settings_v2_wrapper h1,:host .browser_extension_settings_v2_wrapper h2{border:none;color:var(--browser-extension-settings-text-color);padding:0;font-family:var(--font-family);line-height:normal;letter-spacing:normal}:host .browser_extension_settings_v2_wrapper h1{font-size:26px;font-weight:800;margin:18px 0}:host .browser_extension_settings_v2_wrapper h2{font-size:18px;font-weight:600;margin:14px 0}:host .browser_extension_settings_v2_wrapper footer{display:flex;justify-content:center;flex-direction:column;font-size:11px;margin:10px auto 0px;background-color:var(--browser-extension-settings-background-color);color:var(--browser-extension-settings-text-color);font-family:var(--font-family)}:host .browser_extension_settings_v2_wrapper footer a{color:var(--browser-extension-settings-link-color) !important;font-family:var(--font-family);text-decoration:none;padding:0}:host .browser_extension_settings_v2_wrapper footer p{text-align:center;padding:0;margin:2px;line-height:13px;font-size:11px;color:var(--browser-extension-settings-text-color);font-family:var(--font-family)}:host .thin_scrollbar{scrollbar-color:var(--sb-thumb-color) var(--sb-track-color);scrollbar-width:thin}:host .thin_scrollbar::-webkit-scrollbar{width:var(--sb-size)}:host .thin_scrollbar::-webkit-scrollbar-track{background:var(--sb-track-color);border-radius:10px}:host .thin_scrollbar::-webkit-scrollbar-thumb{background:var(--sb-thumb-color);border-radius:10px}.browser_extension_settings_v2_main{min-width:300px;max-height:90vh;overflow-y:auto;overflow-x:hidden;border-radius:var(--browser-extension-settings-border-radius);box-sizing:border-box;padding:10px 15px;background-color:var(--browser-extension-settings-background-color);color:var(--browser-extension-settings-text-color);font-family:var(--font-family)}.browser_extension_settings_v2_main h2{text-align:center;margin:5px 0 0}.browser_extension_settings_v2_main .close-button{cursor:pointer;width:18px;height:18px;opacity:.5;transition:opacity .2s}.browser_extension_settings_v2_main .close-button:hover{opacity:1}.browser_extension_settings_v2_main .option_groups{background-color:var(--browser-extension-settings-group-separator-color);padding:0;border-style:solid;border-color:var(--browser-extension-settings-group-background-color);border-width:6px 15px;border-radius:10px;display:flex;flex-direction:column;gap:1px;margin:10px 0 0}.browser_extension_settings_v2_main .option_groups .action{font-size:14px;padding:6px 0 6px 0;color:var(--browser-extension-settings-link-color);cursor:pointer}.browser_extension_settings_v2_main .bes_external_link{font-size:14px;padding:6px 0 6px 0}.browser_extension_settings_v2_main .bes_external_link a,.browser_extension_settings_v2_main .bes_external_link a:visited,.browser_extension_settings_v2_main .bes_external_link a:hover{color:var(--browser-extension-settings-link-color);font-family:var(--font-family);text-decoration:none;cursor:pointer}.browser_extension_settings_v2_main .option_groups textarea{background-color:var(--browser-extension-settings-background-color);color:var(--browser-extension-settings-text-color);font-size:12px;margin:10px 0 10px 0;padding:4px 8px;height:100px;width:100%;border:1px solid #a9a9a9;border-radius:4px;box-sizing:border-box}.browser_extension_settings_v2_main .switch_option,.browser_extension_settings_v2_main .select_option{display:flex;justify-content:space-between;align-items:center;padding:6px 0 6px 0;font-size:14px}.browser_extension_settings_v2_main .option_groups>*{background-color:var(--browser-extension-settings-group-background-color)}.browser_extension_settings_v2_main .bes_option>.bes_icon{width:24px;height:24px;margin-right:10px}.browser_extension_settings_v2_main .bes_option>.bes_title{margin-right:10px;flex-grow:1}.browser_extension_settings_v2_main .bes_option>.bes_select{color:var(--browser-extension-settings-text-color);box-sizing:border-box;background-color:var(--browser-extension-settings-group-background-color);height:24px;padding:0 2px 0 2px;margin:0;border-radius:6px;border:1px solid #ccc}.browser_extension_settings_v2_main .option_groups .bes_tip{position:relative;margin:0;padding:0 15px 0 0;border:none;max-width:none;font-size:14px}.browser_extension_settings_v2_main .option_groups .bes_tip .bes_tip_anchor{cursor:help;text-decoration:underline}.browser_extension_settings_v2_main .option_groups .bes_tip .bes_tip_content{position:absolute;bottom:15px;left:0;background-color:#fff;color:var(--browser-extension-settings-text-color);text-align:left;overflow-y:auto;max-height:300px;padding:10px;display:none;border-radius:5px;-webkit-box-shadow:0px 10px 39px 10px rgba(62,66,66,.22);-moz-box-shadow:0px 10px 39px 10px rgba(62,66,66,.22);box-shadow:0px 10px 39px 10px rgba(62,66,66,.22) !important}.browser_extension_settings_v2_main .option_groups .bes_tip .bes_tip_anchor:hover+.bes_tip_content,.browser_extension_settings_v2_main .option_groups .bes_tip .bes_tip_content:hover{display:block}.browser_extension_settings_v2_main .option_groups .bes_tip p,.browser_extension_settings_v2_main .option_groups .bes_tip pre{margin:revert;padding:revert}.browser_extension_settings_v2_main .option_groups .bes_tip pre{font-family:Consolas,panic sans,bitstream vera sans mono,Menlo,microsoft yahei,monospace;font-size:13px;letter-spacing:.015em;line-height:120%;white-space:pre;overflow:auto;background-color:#f5f5f5;word-break:normal;overflow-wrap:normal;padding:.5em;border:none}.browser_extension_settings_v2_main .bes_switch_container{--button-width: 51px;--button-height: 24px;--toggle-diameter: 20px;--color-off: #e9e9eb;--color-on: #34c759;width:var(--button-width);height:var(--button-height);position:relative;padding:0;margin:0;flex:none;user-select:none}.browser_extension_settings_v2_main input[type=checkbox]{opacity:0;width:0;height:0;position:absolute}.browser_extension_settings_v2_main .bes_switch{width:100%;height:100%;display:block;background-color:var(--color-off);border-radius:calc(var(--button-height)/2);border:none;cursor:pointer;transition:all .2s ease-out}.browser_extension_settings_v2_main .bes_switch::before{display:none}.browser_extension_settings_v2_main .bes_slider{width:var(--toggle-diameter);height:var(--toggle-diameter);position:absolute;left:2px;top:calc(50% - var(--toggle-diameter)/2);border-radius:50%;background:#fff;box-shadow:0px 3px 8px rgba(0,0,0,.15),0px 3px 1px rgba(0,0,0,.06);transition:all .2s ease-out;cursor:pointer}.browser_extension_settings_v2_main input[type=checkbox]:checked+.bes_switch{background-color:var(--color-on)}.browser_extension_settings_v2_main input[type=checkbox]:checked+.bes_switch .bes_slider{left:calc(var(--button-width) - var(--toggle-diameter) - 2px)}@media(max-width: 500px){:host{right:10px}.browser_extension_settings_v2_main{max-height:85%}}'
    + ':host-context(html.theme-dark),:host-context(body.theme-dark),:host-context(html.dark),:host-context(body.dark),:host-context(html.dark-mode),:host-context(body.dark-mode),:host-context(html[data-theme="dark"]),:host-context(body[data-theme="dark"]),:host-context(html[data-color-scheme="dark"]),:host-context(body[data-color-scheme="dark"]){--browser-extension-settings-background-color:#1f1f23;--browser-extension-settings-text-color:#e5e5e7;--browser-extension-settings-link-color:#7aa2ff;--browser-extension-settings-group-background-color:#2a2a2f;--browser-extension-settings-group-separator-color:#1a1a1f;--sb-thumb-color:#8888aa80;}'
    + ':host-context(html.theme-dark),:host-context(body.theme-dark),:host-context(html.dark),:host-context(body.dark),:host-context(html.dark-mode),:host-context(body.dark-mode),:host-context(html[data-theme="dark"]),:host-context(body[data-theme="dark"]),:host-context(html[data-color-scheme="dark"]),:host-context(body[data-color-scheme="dark"]) .browser_extension_settings_v2_main .option_groups textarea{border-color:#4a4a4a;}'
    + ':host-context(html.theme-dark),:host-context(body.theme-dark),:host-context(html.dark),:host-context(body.dark),:host-context(html.dark-mode),:host-context(body.dark-mode),:host-context(html[data-theme="dark"]),:host-context(body[data-theme="dark"]),:host-context(html[data-color-scheme="dark"]),:host-context(body[data-color-scheme="dark"]) .browser_extension_settings_v2_main .bes_option>.bes_select{border-color:#4a4a4a;}'
    + ':host-context(html.theme-dark),:host-context(body.theme-dark),:host-context(html.dark),:host-context(body.dark),:host-context(html.dark-mode),:host-context(body.dark-mode),:host-context(html[data-theme="dark"]),:host-context(body[data-theme="dark"]),:host-context(html[data-color-scheme="dark"]),:host-context(body[data-color-scheme="dark"]) .browser_extension_settings_v2_main .option_groups .bes_tip .bes_tip_content{background-color:#2b2b30;}'
    + ':host-context(html.theme-dark),:host-context(body.theme-dark),:host-context(html.dark),:host-context(body.dark),:host-context(html.dark-mode),:host-context(body.dark-mode),:host-context(html[data-theme="dark"]),:host-context(body[data-theme="dark"]),:host-context(html[data-color-scheme="dark"]),:host-context(body[data-color-scheme="dark"]) .browser_extension_settings_v2_main .option_groups .bes_tip pre{background-color:#1e1e22;color:var(--browser-extension-settings-text-color);}'
    + ':host-context(html.theme-dark),:host-context(body.theme-dark),:host-context(html.dark),:host-context(body.dark),:host-context(html.dark-mode),:host-context(body.dark-mode),:host-context(html[data-theme="dark"]),:host-context(body[data-theme="dark"]),:host-context(html[data-color-scheme="dark"]),:host-context(body[data-color-scheme="dark"]) .browser_extension_settings_v2_main .bes_switch_container{--color-off:#3a3a3a;}'
    + '@media(prefers-color-scheme: dark){:host{--browser-extension-settings-background-color:#1f1f23;--browser-extension-settings-text-color:#e5e5e7;--browser-extension-settings-link-color:#7aa2ff;--browser-extension-settings-group-background-color:#2a2a2f;--browser-extension-settings-group-separator-color:#1a1a1f;--sb-thumb-color:#8888aa80;}.browser_extension_settings_v2_main .option_groups textarea{border-color:#4a4a4a;}.browser_extension_settings_v2_main .bes_option>.bes_select{border-color:#4a4a4a;}.browser_extension_settings_v2_main .option_groups .bes_tip .bes_tip_content{background-color:#2b2b30;}.browser_extension_settings_v2_main .option_groups .bes_tip pre{background-color:#1e1e22;color:var(--browser-extension-settings-text-color);}.browser_extension_settings_v2_main .bes_switch_container{--color-off:#3a3a3a;}}';
  function createSwitch(options = {}) {
    const container = createElement("label", { class: "bes_switch_container" })
    const checkbox = createElement(
      "input",
      options.checked ? { type: "checkbox", checked: "" } : { type: "checkbox" }
    )
    addElement2(container, checkbox)
    const switchElm = createElement("span", { class: "bes_switch" })
    addElement2(switchElm, "span", { class: "bes_slider" })
    addElement2(container, switchElm)
    if (options.onchange) {
      addEventListener(checkbox, "change", options.onchange)
    }
    return container
  }
  function createSwitchOption(icon, text, options) {
    if (typeof text !== "string") {
      return createSwitchOption(void 0, icon, text)
    }
    const div = createElement("div", { class: "switch_option bes_option" })
    if (icon) {
      addElement2(div, "img", { src: icon, class: "bes_icon" })
    }
    addElement2(div, "span", { textContent: text, class: "bes_title" })
    div.append(createSwitch(options))
    return div
  }
  var besVersion = 81
  var messages = {
    "settings.title": "Settings",
    "settings.otherExtensions": "Other Extensions",
    "settings.locale": "Language",
    "settings.systemLanguage": "System Language",
    "settings.displaySettingsButtonInSideMenu":
      "Display Settings Button in Side Menu",
    "settings.menu.settings": "\u2699\uFE0F Settings",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - Add usertags to links",
    "settings.extensions.links-helper.title": "\u{1F517} Links Helper",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX Minimalist (\u6781\u7B80\u98CE\u683C)",
    "settings.extensions.replace-ugly-avatars.title": "Replace Ugly Avatars",
    "settings.extensions.more-by-pipecraft.title":
      "Find more useful userscripts",
  }
  var en_default = messages
  var messages2 = {
    "settings.title": "\u8BBE\u7F6E",
    "settings.otherExtensions": "\u5176\u4ED6\u6269\u5C55",
    "settings.locale": "\u8BED\u8A00",
    "settings.systemLanguage": "\u7CFB\u7EDF\u8BED\u8A00",
    "settings.displaySettingsButtonInSideMenu":
      "\u5728\u4FA7\u8FB9\u83DC\u5355\u4E2D\u663E\u793A\u8BBE\u7F6E\u6309\u94AE",
    "settings.menu.settings": "\u2699\uFE0F \u8BBE\u7F6E",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F \u5C0F\u9C7C\u6807\u7B7E (UTags) - \u4E3A\u94FE\u63A5\u6DFB\u52A0\u7528\u6237\u6807\u7B7E",
    "settings.extensions.links-helper.title":
      "\u{1F517} \u94FE\u63A5\u52A9\u624B",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX \u6781\u7B80\u98CE\u683C",
    "settings.extensions.replace-ugly-avatars.title":
      "\u8D50\u4F60\u4E2A\u5934\u50CF\u5427",
    "settings.extensions.more-by-pipecraft.title":
      "\u66F4\u591A\u6709\u8DA3\u7684\u811A\u672C",
  }
  var zh_cn_default = messages2
  var messages3 = {
    "settings.title": "\u8A2D\u5B9A",
    "settings.otherExtensions": "\u5176\u4ED6\u64F4\u5145\u529F\u80FD",
    "settings.locale": "\u8A9E\u8A00",
    "settings.systemLanguage": "\u7CFB\u7D71\u8A9E\u8A00",
    "settings.displaySettingsButtonInSideMenu":
      "\u5728\u5074\u908A\u9078\u55AE\u4E2D\u986F\u793A\u8A2D\u5B9A\u6309\u9215",
    "settings.menu.settings": "\u2699\uFE0F \u8A2D\u5B9A",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F \u5C0F\u9B5A\u6A19\u7C64 (UTags) - \u70BA\u9023\u7D50\u6DFB\u52A0\u7528\u6236\u6A19\u7C64",
    "settings.extensions.links-helper.title":
      "\u{1F517} \u9023\u7D50\u52A9\u624B",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX \u6975\u7C21\u98A8\u683C",
    "settings.extensions.replace-ugly-avatars.title":
      "\u8CDC\u4F60\u500B\u982D\u50CF\u5427",
    "settings.extensions.more-by-pipecraft.title":
      "\u66F4\u591A\u6709\u8DA3\u7684\u8173\u672C",
  }
  var zh_hk_default = messages3
  var messages4 = {
    "settings.title": "\u8A2D\u5B9A",
    "settings.otherExtensions": "\u5176\u4ED6\u64F4\u5145\u529F\u80FD",
    "settings.locale": "\u8A9E\u8A00",
    "settings.systemLanguage": "\u7CFB\u7D71\u8A9E\u8A00",
    "settings.displaySettingsButtonInSideMenu":
      "\u5728\u5074\u908A\u9078\u55AE\u4E2D\u986F\u793A\u8A2D\u5B9A\u6309\u9215",
    "settings.menu.settings": "\u2699\uFE0F \u8A2D\u5B9A",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F \u5C0F\u9B5A\u6A19\u7C64 (UTags) - \u70BA\u9023\u7D50\u65B0\u589E\u4F7F\u7528\u8005\u6A19\u7C64",
    "settings.extensions.links-helper.title":
      "\u{1F517} \u9023\u7D50\u52A9\u624B",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX \u6975\u7C21\u98A8\u683C",
    "settings.extensions.replace-ugly-avatars.title":
      "\u66FF\u63DB\u919C\u964B\u7684\u982D\u50CF",
    "settings.extensions.more-by-pipecraft.title":
      "\u66F4\u591A\u6709\u8DA3\u7684\u8173\u672C",
  }
  var zh_tw_default = messages4
  var messages5 = {
    "settings.title": "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438",
    "settings.otherExtensions":
      "\u0414\u0440\u0443\u0433\u0438\u0435 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u044F",
    "settings.locale": "\u042F\u0437\u044B\u043A",
    "settings.systemLanguage":
      "\u0421\u0438\u0441\u0442\u0435\u043C\u043D\u044B\u0439 \u044F\u0437\u044B\u043A",
    "settings.displaySettingsButtonInSideMenu":
      "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u044C \u043A\u043D\u043E\u043F\u043A\u0443 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A \u0432 \u0431\u043E\u043A\u043E\u0432\u043E\u043C \u043C\u0435\u043D\u044E",
    "settings.menu.settings":
      "\u2699\uFE0F \u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - \u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u0438\u0435 \u0442\u0435\u0433\u0438 \u043A \u0441\u0441\u044B\u043B\u043A\u0430\u043C",
    "settings.extensions.links-helper.title":
      "\u{1F517} \u041F\u043E\u043C\u043E\u0449\u043D\u0438\u043A \u0441\u0441\u044B\u043B\u043E\u043A",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX \u041C\u0438\u043D\u0438\u043C\u0430\u043B\u0438\u0441\u0442\u0438\u0447\u043D\u044B\u0439 \u0441\u0442\u0438\u043B\u044C",
    "settings.extensions.replace-ugly-avatars.title":
      "\u0417\u0430\u043C\u0435\u043D\u0438\u0442\u044C \u043D\u0435\u043A\u0440\u0430\u0441\u0438\u0432\u044B\u0435 \u0430\u0432\u0430\u0442\u0430\u0440\u044B",
    "settings.extensions.more-by-pipecraft.title":
      "\u041D\u0430\u0439\u0442\u0438 \u0431\u043E\u043B\u044C\u0448\u0435 \u043F\u043E\u043B\u0435\u0437\u043D\u044B\u0445 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u0438\u0445 \u0441\u043A\u0440\u0438\u043F\u0442\u043E\u0432",
  }
  var ru_default = messages5
  var messages6 = {
    "settings.title": "\uC124\uC815",
    "settings.otherExtensions":
      "\uAE30\uD0C0 \uD655\uC7A5 \uD504\uB85C\uADF8\uB7A8",
    "settings.locale": "\uC5B8\uC5B4",
    "settings.systemLanguage": "\uC2DC\uC2A4\uD15C \uC5B8\uC5B4",
    "settings.displaySettingsButtonInSideMenu":
      "\uC0AC\uC774\uB4DC \uBA54\uB274\uC5D0 \uC124\uC815 \uBC84\uD2BC \uD45C\uC2DC",
    "settings.menu.settings": "\u2699\uFE0F \uC124\uC815",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - \uB9C1\uD06C\uC5D0 \uC0AC\uC6A9\uC790 \uD0DC\uADF8 \uCD94\uAC00",
    "settings.extensions.links-helper.title":
      "\u{1F517} \uB9C1\uD06C \uB3C4\uC6B0\uBBF8",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX \uBBF8\uB2C8\uBA40 \uC2A4\uD0C0\uC77C",
    "settings.extensions.replace-ugly-avatars.title":
      "\uBABB\uC0DD\uAE34 \uC544\uBC14\uD0C0 \uAD50\uCCB4",
    "settings.extensions.more-by-pipecraft.title":
      "\uB354 \uC720\uC6A9\uD55C \uC0AC\uC6A9\uC790 \uC2A4\uD06C\uB9BD\uD2B8 \uCC3E\uAE30",
  }
  var ko_default = messages6
  var messages7 = {
    "settings.title": "\u8A2D\u5B9A",
    "settings.otherExtensions":
      "\u305D\u306E\u4ED6\u306E\u62E1\u5F35\u6A5F\u80FD",
    "settings.locale": "\u8A00\u8A9E",
    "settings.systemLanguage": "\u30B7\u30B9\u30C6\u30E0\u8A00\u8A9E",
    "settings.displaySettingsButtonInSideMenu":
      "\u30B5\u30A4\u30C9\u30E1\u30CB\u30E5\u30FC\u306B\u8A2D\u5B9A\u30DC\u30BF\u30F3\u3092\u8868\u793A",
    "settings.menu.settings": "\u2699\uFE0F \u8A2D\u5B9A",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - \u30EA\u30F3\u30AF\u306B\u30E6\u30FC\u30B6\u30FC\u30BF\u30B0\u3092\u8FFD\u52A0",
    "settings.extensions.links-helper.title":
      "\u{1F517} \u30EA\u30F3\u30AF\u30D8\u30EB\u30D1\u30FC",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX \u30DF\u30CB\u30DE\u30EB\u30B9\u30BF\u30A4\u30EB",
    "settings.extensions.replace-ugly-avatars.title":
      "\u919C\u3044\u30A2\u30D0\u30BF\u30FC\u3092\u7F6E\u304D\u63DB\u3048\u308B",
    "settings.extensions.more-by-pipecraft.title":
      "\u3088\u308A\u4FBF\u5229\u306A\u30E6\u30FC\u30B6\u30FC\u30B9\u30AF\u30EA\u30D7\u30C8\u3092\u898B\u3064\u3051\u308B",
  }
  var ja_default = messages7
  var messages8 = {
    "settings.title": "Param\xE8tres",
    "settings.otherExtensions": "Autres extensions",
    "settings.locale": "Langue",
    "settings.systemLanguage": "Langue du syst\xE8me",
    "settings.displaySettingsButtonInSideMenu":
      "Afficher le bouton de param\xE8tres dans le menu lat\xE9ral",
    "settings.menu.settings": "\u2699\uFE0F Param\xE8tres",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - Ajouter des balises utilisateur aux liens",
    "settings.extensions.links-helper.title": "\u{1F517} Assistant de liens",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title": "v2ex.min - Style minimaliste V2EX",
    "settings.extensions.replace-ugly-avatars.title":
      "Remplacer les avatars laids",
    "settings.extensions.more-by-pipecraft.title":
      "Trouver plus de scripts utilisateur utiles",
  }
  var fr_default = messages8
  var messages9 = {
    "settings.title": "Einstellungen",
    "settings.otherExtensions": "Andere Erweiterungen",
    "settings.locale": "Sprache",
    "settings.systemLanguage": "Systemsprache",
    "settings.displaySettingsButtonInSideMenu":
      "Einstellungsschaltfl\xE4che im Seitenmen\xFC anzeigen",
    "settings.menu.settings": "\u2699\uFE0F Einstellungen",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - Benutzer-Tags zu Links hinzuf\xFCgen",
    "settings.extensions.links-helper.title": "\u{1F517} Link-Assistent",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - V2EX Minimalistischer Stil",
    "settings.extensions.replace-ugly-avatars.title":
      "H\xE4ssliche Avatare ersetzen",
    "settings.extensions.more-by-pipecraft.title":
      "Weitere n\xFCtzliche Benutzerskripte finden",
  }
  var de_default = messages9
  var messages10 = {
    "settings.title": "Impostazioni",
    "settings.otherExtensions": "Altre estensioni",
    "settings.locale": "Lingua",
    "settings.systemLanguage": "Lingua del sistema",
    "settings.displaySettingsButtonInSideMenu":
      "Mostra pulsante impostazioni nel menu laterale",
    "settings.menu.settings": "\u2699\uFE0F Impostazioni",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - Aggiungi tag utente ai collegamenti",
    "settings.extensions.links-helper.title":
      "\u{1F517} Assistente collegamenti",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title": "v2ex.min - Stile minimalista V2EX",
    "settings.extensions.replace-ugly-avatars.title":
      "Sostituisci avatar brutti",
    "settings.extensions.more-by-pipecraft.title":
      "Trova pi\xF9 script utente utili",
  }
  var it_default = messages10
  var messages11 = {
    "settings.title": "Configuraci\xF3n",
    "settings.otherExtensions": "Otras extensiones",
    "settings.locale": "Idioma",
    "settings.systemLanguage": "Idioma del sistema",
    "settings.displaySettingsButtonInSideMenu":
      "Mostrar bot\xF3n de configuraci\xF3n en el men\xFA lateral",
    "settings.menu.settings": "\u2699\uFE0F Configuraci\xF3n",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - Agregar etiquetas de usuario a los enlaces",
    "settings.extensions.links-helper.title": "\u{1F517} Asistente de enlaces",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title": "v2ex.min - Estilo minimalista V2EX",
    "settings.extensions.replace-ugly-avatars.title":
      "Reemplazar avatares feos",
    "settings.extensions.more-by-pipecraft.title":
      "Encontrar m\xE1s scripts de usuario \xFAtiles",
  }
  var es_default = messages11
  var messages12 = {
    "settings.title": "Configura\xE7\xF5es",
    "settings.otherExtensions": "Outras extens\xF5es",
    "settings.locale": "Idioma",
    "settings.systemLanguage": "Idioma do sistema",
    "settings.displaySettingsButtonInSideMenu":
      "Exibir bot\xE3o de configura\xE7\xF5es no menu lateral",
    "settings.menu.settings": "\u2699\uFE0F Configura\xE7\xF5es",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - Adicionar tags de usu\xE1rio aos links",
    "settings.extensions.links-helper.title": "\u{1F517} Assistente de links",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title": "v2ex.min - Estilo minimalista V2EX",
    "settings.extensions.replace-ugly-avatars.title":
      "Substituir avatares feios",
    "settings.extensions.more-by-pipecraft.title":
      "Encontrar mais scripts de usu\xE1rio \xFAteis",
  }
  var pt_default = messages12
  var messages13 = {
    "settings.title": "C\xE0i \u0111\u1EB7t",
    "settings.otherExtensions": "Ti\u1EC7n \xEDch m\u1EDF r\u1ED9ng kh\xE1c",
    "settings.locale": "Ng\xF4n ng\u1EEF",
    "settings.systemLanguage": "Ng\xF4n ng\u1EEF h\u1EC7 th\u1ED1ng",
    "settings.displaySettingsButtonInSideMenu":
      "Hi\u1EC3n th\u1ECB n\xFAt c\xE0i \u0111\u1EB7t trong menu b\xEAn",
    "settings.menu.settings": "\u2699\uFE0F C\xE0i \u0111\u1EB7t",
    "settings.extensions.utags.title":
      "\u{1F3F7}\uFE0F UTags - Th\xEAm th\u1EBB ng\u01B0\u1EDDi d\xF9ng v\xE0o li\xEAn k\u1EBFt",
    "settings.extensions.links-helper.title":
      "\u{1F517} Tr\u1EE3 l\xFD li\xEAn k\u1EBFt",
    "settings.extensions.v2ex.rep.title":
      "V2EX.REP - \u4E13\u6CE8\u63D0\u5347 V2EX \u4E3B\u9898\u56DE\u590D\u6D4F\u89C8\u4F53\u9A8C",
    "settings.extensions.v2ex.min.title":
      "v2ex.min - Phong c\xE1ch t\u1ED1i gi\u1EA3n V2EX",
    "settings.extensions.replace-ugly-avatars.title":
      "Thay th\u1EBF avatar x\u1EA5u",
    "settings.extensions.more-by-pipecraft.title":
      "T\xECm th\xEAm script ng\u01B0\u1EDDi d\xF9ng h\u1EEFu \xEDch",
  }
  var vi_default = messages13
  var localeMap = {
    en: en_default,
    "en-us": en_default,
    zh: zh_cn_default,
    "zh-cn": zh_cn_default,
    "zh-hk": zh_hk_default,
    "zh-tw": zh_tw_default,
    ru: ru_default,
    "ru-ru": ru_default,
    ko: ko_default,
    "ko-kr": ko_default,
    ja: ja_default,
    "ja-jp": ja_default,
    fr: fr_default,
    "fr-fr": fr_default,
    de: de_default,
    "de-de": de_default,
    it: it_default,
    "it-it": it_default,
    es: es_default,
    "es-es": es_default,
    pt: pt_default,
    "pt-pt": pt_default,
    "pt-br": pt_default,
    vi: vi_default,
    "vi-vn": vi_default,
  }
  var localeNames = {
    en: "English",
    "en-us": "English (US)",
    zh: "\u4E2D\u6587",
    "zh-cn": "\u4E2D\u6587 (\u7B80\u4F53)",
    "zh-hk": "\u4E2D\u6587 (\u9999\u6E2F)",
    "zh-tw": "\u4E2D\u6587 (\u53F0\u7063)",
    ru: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439",
    "ru-ru": "\u0420\u0443\u0441\u0441\u043A\u0438\u0439",
    ko: "\uD55C\uAD6D\uC5B4",
    "ko-kr": "\uD55C\uAD6D\uC5B4",
    ja: "\u65E5\u672C\u8A9E",
    "ja-jp": "\u65E5\u672C\u8A9E",
    fr: "Fran\xE7ais",
    "fr-fr": "Fran\xE7ais",
    de: "Deutsch",
    "de-de": "Deutsch",
    it: "Italiano",
    "it-it": "Italiano",
    es: "Espa\xF1ol",
    "es-es": "Espa\xF1ol",
    pt: "Portugu\xEAs",
    "pt-pt": "Portugu\xEAs",
    "pt-br": "Portugu\xEAs (Brasil)",
    vi: "Ti\u1EBFng Vi\u1EC7t",
    "vi-vn": "Ti\u1EBFng Vi\u1EC7t",
  }
  var locales = Object.keys(localeMap)
  initAvailableLocales(locales)
  var i = initI18n(localeMap, getPrefferedLocale())
  function resetI18n(locale) {
    i = initI18n(localeMap, locale || getPrefferedLocale())
  }
  var prefix = "browser_extension_settings_v2_"
  var getSettingsElement = () => {
    const wrapper = getSettingsWrapper()
    return (
      (wrapper == null
        ? void 0
        : wrapper.querySelector(".".concat(prefix, "main"))) || void 0
    )
  }
  var storageKey = "settings"
  void registerStorageKey(storageKey)
  var settingsOptions
  var settingsTable = {}
  var settings = {}
  async function getSettings() {
    let settings2 = await getValue2(storageKey)
    if (!settings2 || typeof settings2 !== "object") {
      settings2 = {}
    }
    return settings2
  }
  async function saveSettingsValue(key, value) {
    const settings2 = await getSettings()
    settings2[key] =
      settingsTable[key] && settingsTable[key].defaultValue === value
        ? void 0
        : value
    await setValue2(storageKey, settings2)
  }
  async function saveSettingsValues(values) {
    const settings2 = await getSettings()
    for (const key in values) {
      if (Object.hasOwn(values, key)) {
        const value = values[key]
        settings2[key] =
          settingsTable[key] && settingsTable[key].defaultValue === value
            ? void 0
            : value
      }
    }
    await setValue2(storageKey, settings2)
  }
  function getSettingsValue(key) {
    var _a
    return Object.hasOwn(settings, key)
      ? settings[key]
      : (_a = settingsTable[key]) == null
        ? void 0
        : _a.defaultValue
  }
  var closeModal = () => {
    const settingsContainer = getSettingsContainer()
    if (settingsContainer) {
      settingsContainer.remove()
    }
    removeEventListener(doc, "click", onDocumentClick, true)
    removeEventListener(doc, "keydown", onDocumentKeyDown, true)
    removeEventListener(win, "beforeShowSettings", onBeforeShowSettings, true)
  }
  function hideSettings() {
    var _a
    if (win.self !== win.top) {
      ;(_a = win.top) == null
        ? void 0
        : _a.postMessage(
            {
              type: "bes-hide-settings",
              id: settingsOptions == null ? void 0 : settingsOptions.id,
            },
            "*"
          )
      return
    }
    closeModal()
  }
  function isSettingsShown() {
    const settingsContainer = $(".".concat(prefix, "container"))
    return Boolean(settingsContainer)
  }
  var onDocumentClick = (event) => {
    var _a
    const path =
      ((_a = event.composedPath) == null ? void 0 : _a.call(event)) || []
    const insideContainer = path.some((node) => {
      var _a2
      return (
        node instanceof HTMLElement &&
        ((_a2 = node.classList) == null
          ? void 0
          : _a2.contains("".concat(prefix, "container")))
      )
    })
    if (insideContainer) {
      return
    }
    closeModal()
  }
  var onDocumentKeyDown = (event) => {
    if (event.defaultPrevented) {
      return
    }
    if (event.key === "Escape") {
      closeModal()
      event.preventDefault()
    }
  }
  async function updateOptions() {
    if (!getSettingsElement()) {
      return
    }
    for (const key in settingsTable) {
      if (Object.hasOwn(settingsTable, key)) {
        const item = settingsTable[key]
        const type = item.type || "switch"
        switch (type) {
          case "switch": {
            const root = getSettingsElement()
            const checkbox = $(
              '.option_groups .switch_option[data-key="'.concat(
                key,
                '"] input'
              ),
              root
            )
            if (checkbox) {
              checkbox.checked = getSettingsValue(key)
            }
            break
          }
          case "select": {
            const root = getSettingsElement()
            const options = $$(
              '.option_groups .select_option[data-key="'.concat(
                key,
                '"] .bes_select option'
              ),
              root
            )
            for (const option of options) {
              option.selected = option.value === String(getSettingsValue(key))
            }
            break
          }
          case "textarea": {
            const root = getSettingsElement()
            const textArea = $(
              '.option_groups textarea[data-key="'.concat(key, '"]'),
              root
            )
            if (textArea) {
              textArea.value = getSettingsValue(key)
            }
            break
          }
          default: {
            break
          }
        }
      }
    }
    if (typeof settingsOptions.onViewUpdate === "function") {
      const settingsMain = createSettingsElement()
      settingsOptions.onViewUpdate(settingsMain)
    }
  }
  function getSettingsContainer(create = false) {
    const container = $(".".concat(prefix, "container"))
    if (container) {
      const theVersion = parseInt10(container.dataset.besVersion, 0)
      if (theVersion < besVersion) {
        container.dataset.besVersion = String(besVersion)
      }
      return container
    }
    if (create) {
      return addElement2(doc.documentElement, "div", {
        class: "".concat(prefix, "container"),
        "data-bes-version": besVersion,
      })
    }
  }
  function getSettingsShadowRoot() {
    const container = getSettingsContainer(true)
    if (container == null ? void 0 : container.attachShadow) {
      return container.shadowRoot || container.attachShadow({ mode: "open" })
    }
    return void 0
  }
  function getSettingsWrapper() {
    const shadow = getSettingsShadowRoot()
    if (!shadow) {
      const container = getSettingsContainer(true)
      return (
        $(".".concat(prefix, "wrapper"), container) ||
        addElement2(container, "div", { class: "".concat(prefix, "wrapper") })
      )
    }
    let wrapper = shadow.querySelector(".".concat(prefix, "wrapper"))
    if (!wrapper) {
      wrapper = createElement("div", { class: "".concat(prefix, "wrapper") })
      shadow.append(wrapper)
      const existStyle = shadow.querySelector("style")
      if (!existStyle) {
        const styleElm = createElement("style")
        styleElm.textContent = style_default
        shadow.append(styleElm)
      }
    }
    return wrapper
  }
  function createSettingsElement() {
    let settingsMain = getSettingsElement()
    if (!settingsMain) {
      const wrapper = getSettingsWrapper()
      for (const element of $$(".".concat(prefix, "main"))) {
        element.remove()
      }
      settingsMain = addElement2(wrapper, "div", {
        class: "".concat(prefix, "main thin_scrollbar"),
      })
      const header = addElement2(settingsMain, "header", {
        style: "display: flex; justify-content: flex-end;",
      })
      addElement2(header, "div", {
        class: "close-button",
        innerHTML: createHTML(
          '<svg viewBox="0 0 24 24" width="100%" height="100%" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'
        ),
        onclick: hideSettings,
      })
      if (settingsOptions.title) {
        addElement2(settingsMain, "h2", { textContent: settingsOptions.title })
      }
      const optionGroups = []
      const getOptionGroup = (index) => {
        if (index > optionGroups.length) {
          for (let i3 = optionGroups.length; i3 < index; i3++) {
            const optionGroup = addElement2(settingsMain, "div", {
              class: "option_groups",
            })
            if (optionGroup) optionGroups.push(optionGroup)
          }
        }
        return optionGroups[index - 1]
      }
      for (const key in settingsTable) {
        if (Object.hasOwn(settingsTable, key)) {
          const item = settingsTable[key]
          const type = item.type || "switch"
          const group = item.group || 1
          const optionGroup = getOptionGroup(group)
          switch (type) {
            case "switch": {
              const switchOption = createSwitchOption(item.icon, item.title, {
                async onchange(event) {
                  const checkbox = event.target
                  if (checkbox) {
                    let result = true
                    if (typeof item.onConfirmChange === "function") {
                      result = item.onConfirmChange(checkbox.checked)
                    }
                    if (result) {
                      await saveSettingsValue(key, checkbox.checked)
                    } else {
                      checkbox.checked = !checkbox.checked
                    }
                  }
                },
              })
              switchOption.dataset.key = key
              addElement2(optionGroup, switchOption)
              break
            }
            case "textarea": {
              let timeoutId
              const div = addElement2(optionGroup, "div", {
                class: "bes_textarea",
              })
              addElement2(div, "textarea", {
                "data-key": key,
                placeholder: item.placeholder || "",
                onkeyup(event) {
                  const textArea = event.target
                  if (timeoutId) {
                    clearTimeout(timeoutId)
                    timeoutId = void 0
                  }
                  timeoutId = setTimeout(async () => {
                    if (textArea) {
                      await saveSettingsValue(key, textArea.value.trim())
                    }
                  }, 100)
                },
              })
              break
            }
            case "action": {
              addElement2(optionGroup, "a", {
                "data-key": key,
                class: "action",
                textContent: item.title,
                onclick: item.onclick,
              })
              break
            }
            case "externalLink": {
              const div4 = addElement2(optionGroup, "div", {
                class: "bes_external_link",
              })
              addElement2(div4, "a", {
                "data-key": key,
                textContent: item.title,
                href: item.url,
                target: "_blank",
              })
              break
            }
            case "select": {
              const div = addElement2(optionGroup, "div", {
                class: "select_option bes_option",
                "data-key": key,
              })
              if (item.icon) {
                addElement2(div, "img", { src: item.icon, class: "bes_icon" })
              }
              addElement2(div, "span", {
                textContent: item.title,
                class: "bes_title",
              })
              const select = addElement2(div, "select", {
                class: "bes_select",
                async onchange() {
                  await saveSettingsValue(key, select.value)
                },
              })
              for (const option of Object.entries(item.options)) {
                addElement2(select, "option", {
                  textContent: option[0],
                  value: option[1],
                })
              }
              break
            }
            case "tip": {
              const tip = addElement2(optionGroup, "div", {
                class: "bes_tip",
              })
              addElement2(tip, "a", {
                class: "bes_tip_anchor",
                textContent: item.title,
              })
              const tipContent = addElement2(tip, "div", {
                class: "bes_tip_content",
                innerHTML: createHTML(item.tipContent),
              })
              break
            }
            default: {
              break
            }
          }
        }
      }
      if (settingsOptions.footer) {
        const footer = addElement2(settingsMain, "footer")
        footer.innerHTML = createHTML(
          typeof settingsOptions.footer === "string"
            ? settingsOptions.footer
            : '<p>Made with \u2764\uFE0F by\n      <a href="https://www.pipecraft.net/" target="_blank">\n        Pipecraft\n      </a></p>'
        )
      }
    }
    return settingsMain
  }
  function addCommonSettings(settingsTable2, options) {
    let maxGroup = 0
    for (const key in settingsTable2) {
      if (Object.hasOwn(settingsTable2, key)) {
        const item = settingsTable2[key]
        const group = item.group || 1
        if (group > maxGroup) {
          maxGroup = group
        }
      }
    }
    if (options.locale) {
      settingsTable2.locale = {
        title: i("settings.locale"),
        type: "select",
        defaultValue: "",
        options: {},
        group: ++maxGroup,
      }
    }
  }
  function handleShowSettingsUrl() {
    const hashString = "#!show-settings-".concat(settingsOptions.id)
    if (location.hash === hashString) {
      setTimeout(showSettings, 100)
      history.replaceState({}, "", location.href.replace(hashString, ""))
    }
  }
  function onBeforeShowSettings() {
    closeModal()
  }
  async function showSettings() {
    var _a
    if (win.self !== win.top) {
      ;(_a = win.top) == null
        ? void 0
        : _a.postMessage(
            {
              type: "bes-show-settings",
              id: settingsOptions == null ? void 0 : settingsOptions.id,
            },
            "*"
          )
      return
    }
    closeModal()
    const event = new CustomEvent("beforeShowSettings")
    win.dispatchEvent(event)
    addEventListener(win, "beforeShowSettings", onBeforeShowSettings, true)
    createSettingsElement()
    await updateOptions()
    addEventListener(doc, "click", onDocumentClick, true)
    addEventListener(doc, "keydown", onDocumentKeyDown, true)
  }
  var lastLocale
  var resetSettingsUI = (optionsProvider) => {
    lastLocale = getSettingsValue("locale") || getPrefferedLocale()
    resetI18n(lastLocale)
    const options = optionsProvider()
    settingsOptions = options
    settingsTable = __spreadValues({}, options.settingsTable)
    const availableLocales3 = options.availableLocales
    addCommonSettings(settingsTable, {
      locale: Boolean(
        availableLocales3 == null ? void 0 : availableLocales3.length
      ),
    })
    if (availableLocales3 == null ? void 0 : availableLocales3.length) {
      initAvailableLocales(availableLocales3)
      const localeSelect = settingsTable.locale
      localeSelect.options = {
        [i("settings.systemLanguage")]: "",
      }
      for (const locale of availableLocales3) {
        const lowerCaseLocale = locale.toLowerCase()
        const displayName = localeNames[lowerCaseLocale] || locale
        localeSelect.options[displayName] = locale
      }
    }
  }
  var initSettings = async (optionsProvider) => {
    await addValueChangeListener2(storageKey, async () => {
      settings = await getSettings()
      await updateOptions()
      const newLocale = getSettingsValue("locale") || getPrefferedLocale()
      if (lastLocale !== newLocale) {
        const isShown = isSettingsShown()
        closeModal()
        resetI18n(newLocale)
        lastLocale = newLocale
        setTimeout(() => {
          resetSettingsUI(optionsProvider)
        }, 50)
        if (isShown) {
          setTimeout(showSettings, 100)
        }
      }
      if (typeof settingsOptions.onValueChange === "function") {
        settingsOptions.onValueChange()
      }
    })
    settings = await getSettings()
    resetSettingsUI(optionsProvider)
    setTimeout(() => {
      resetSettingsUI(optionsProvider)
    }, 50)
    void registerMenuCommand(i("settings.menu.settings"), showSettings, {
      accessKey: "o",
    })
    addEventListener(win, "message", (event) => {
      if (
        !event.data ||
        event.data.id !==
          (settingsOptions == null ? void 0 : settingsOptions.id)
      ) {
        return
      }
      if (event.data.type === "bes-show-settings") {
        void showSettings()
      } else if (event.data.type === "bes-hide-settings") {
        hideSettings()
      }
    })
    handleShowSettingsUrl()
  }
  /************************************************************************************************************************************************
   *                                                  START: AVATAR MANAGER INTEGRATION                                                           *
   *                                                                                                                                              *
   ************************************************************************************************************************************************/
  /**
   * [ENHANCED] Helper to convert relative URLs to absolute, with improved data URL support.
   * @param {string | null | undefined} url
   * @returns {string}
   */
  function toAbsoluteURL(url) {
      if (!url) return '';

      // Enhanced data URL detection and validation
      if (url.startsWith('data:')) {
          try {
              // Validate data URL format
              const [header, data] = url.split(',');
              if (header && data) {
                  // Basic format validation
                  if (header.includes('image/')) {
                      return url; // Valid data URL
                  }
              }
              console.warn('Invalid data URL format:', url.substring(0, 100) + '...');
              return url; // Return as is, let browser handle
          } catch (error) {
              console.error('Error processing data URL:', error);
              return url;
          }
      }

      if (url.startsWith('http') || url.startsWith('blob:')) {
          return url;
      }
      if (url.startsWith('//')) {
          return location.protocol + url;
      }
      if (url.startsWith('/')) {
          return location.origin + url;
      }
      return url;
  }

  /**
   * [NEW] Enhanced utility to convert data URL to blob URL for better compatibility
   * @param {string} dataUrl
   * @returns {Promise<string>}
   */
  async function dataUrlToBlobUrl(dataUrl) {
      try {
          if (!dataUrl.startsWith('data:')) {
              return dataUrl; // Not a data URL
          }

          const response = await fetch(dataUrl);
          const blob = await response.blob();
          return URL.createObjectURL(blob);
      } catch (error) {
          console.error('Failed to convert data URL to blob URL:', error);
          return dataUrl; // Fallback to original
      }
  }

  /**
   * [NEW] Enhanced utility to validate image URLs
   * @param {string} url
   * @returns {Promise<boolean>}
   */
  async function validateImageUrl(url) {
      return new Promise((resolve) => {
          if (!url) {
              resolve(false);
              return;
          }

          if (url.startsWith('data:image/')) {
              // For data URLs, try to validate the format
              try {
                  const [header] = url.split(',');
                  resolve(header.includes('image/'));
              } catch {
                  resolve(false);
              }
              return;
          }

          const img = new Image();
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = url;

          // Timeout after 5 seconds
          setTimeout(() => resolve(false), 5000);
      });
  }

	  class AvatarManager {
	      constructor() {
	          this.host = null;
	          this.root = null;
	          this.modal = null;
	          this.avatarData = {};
	          this.selectedUsers = new Set();
	          this.currentView = 'currentPage';
	          this.storageKey = storageKey4;
          this.init();
      }

	      init() {
	          this.createModal();
	          this.bindEvents();
	      }

	      getStyles(useShadow = true) {
	          const hostSelector = useShadow ? ':host' : '#rua-avatar-manager-host';
	          const darkHostSelector = useShadow
	              ? ':host-context(html.theme-dark), :host-context(body.theme-dark), :host-context(html.dark), :host-context(body.dark), :host-context(html.dark-mode), :host-context(body.dark-mode), :host-context(html[data-theme="dark"]), :host-context(body[data-theme="dark"]), :host-context(html[data-color-scheme="dark"]), :host-context(body[data-color-scheme="dark"])'
	              : 'html.theme-dark #rua-avatar-manager-host, body.theme-dark #rua-avatar-manager-host, html.dark #rua-avatar-manager-host, body.dark #rua-avatar-manager-host, html.dark-mode #rua-avatar-manager-host, body.dark-mode #rua-avatar-manager-host, html[data-theme="dark"] #rua-avatar-manager-host, body[data-theme="dark"] #rua-avatar-manager-host, html[data-color-scheme="dark"] #rua-avatar-manager-host, body[data-color-scheme="dark"] #rua-avatar-manager-host';
	          return `
	              ${hostSelector} {
	                  all: initial;
	                  --am-bg-primary: #ffffff; --am-bg-secondary: #f8f9fa; --am-bg-tertiary: #e9ecef; --am-bg-info: #d1ecf1;
	                  --am-text-primary: #212529; --am-text-secondary: #6c757d; --am-text-tertiary: #999999; --am-text-info: #0c5460;
	                  --am-border-color: #dee2e6; --am-hover-bg: #e9ecef; --am-accent-color: #007bff;
	                  --am-accent-hover: #0056b3; --am-danger-color: #dc3545; --am-danger-hover: #c82333;
	                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
	              }
	              ${darkHostSelector} {
	                  --am-bg-primary: #1e1f22; --am-bg-secondary: #2b2d31; --am-bg-tertiary: #313338; --am-bg-info: #2c4a6b;
	                  --am-text-primary: #dbdee1; --am-text-secondary: #b5bac1; --am-text-tertiary: #999999; --am-text-info: #a8c8ec;
	                  --am-border-color: #404040; --am-hover-bg: #3a3a3a; --am-accent-color: #5865f2;
	                  --am-accent-hover: #4752c4; --am-danger-color: #f23f42; --am-danger-hover: #c93033;
	              }
	              @media (prefers-color-scheme: dark) {
	                  ${hostSelector} {
	                      --am-bg-primary: #1e1f22; --am-bg-secondary: #2b2d31; --am-bg-tertiary: #313338; --am-bg-info: #2c4a6b;
	                      --am-text-primary: #dbdee1; --am-text-secondary: #b5bac1; --am-text-tertiary: #999999; --am-text-info: #a8c8ec;
	                      --am-border-color: #404040; --am-hover-bg: #3a3a3a; --am-accent-color: #5865f2;
	                      --am-accent-hover: #4752c4; --am-danger-color: #f23f42; --am-danger-hover: #c93033;
	                  }
	              }
	              #avatar-manager-modal {
	                  position: fixed; inset: 0; width: 100vw; height: 100vh;
	                  margin: 0; padding: 0; border: 0; background-color: rgba(0, 0, 0, 0.6);
	                  backdrop-filter: blur(4px); display: block; overflow: hidden;
	                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
	                  color: var(--am-text-primary); line-height: normal;
	              }
	              #avatar-manager-modal, #avatar-manager-modal * { box-sizing: border-box; }
	              #avatar-manager-content {
	                  position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
	                  width: 90%; max-width: 800px; max-height: 90%; min-height: 550px;
	                  background-color: var(--am-bg-primary); border-radius: 12px;
                  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3); overflow: hidden;
                  display: flex; flex-direction: column; color: var(--am-text-primary);
              }
              .avatar-manager-header {
                  padding: 8px 20px; border-bottom: 1px solid var(--am-border-color);
                  display: flex; justify-content: space-between; align-items: center;
                  background-color: var(--am-bg-secondary); flex-shrink: 0;
              }
              .avatar-manager-title { font-size: 16px; font-weight: 600; margin: 0; }
              .avatar-manager-close {
                  background: none; border: none; font-size: 24px; cursor: pointer;
                  color: var(--am-text-secondary); padding: 4px; border-radius: 4px; transition: background-color 0.2s;
              }
              .avatar-manager-close:hover { background-color: var(--am-hover-bg); }
              .avatar-manager-toolbar {
                  padding: 8px 20px; border-bottom: 1px solid var(--am-border-color);
                  display: flex; gap: 12px; flex-wrap: wrap; align-items: center; justify-content: space-between;
                  background-color: var(--am-bg-primary); flex-shrink: 0;
              }
              .avatar-manager-toolbar-left, .avatar-manager-toolbar-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
              .avatar-manager-tabs { display: flex; border: 1px solid var(--am-border-color); border-radius: 6px; overflow: hidden; }
              .avatar-manager-tab-btn {
                  padding: 6px 14px; border: none; background-color: transparent;
                  color: var(--am-text-secondary); cursor: pointer; font-size: 13px;
                  font-weight: 500; transition: all 0.2s; border-right: 1px solid var(--am-border-color);
              }
              .avatar-manager-tab-btn:last-child { border-right: none; }
              .avatar-manager-tab-btn.active { background-color: var(--am-accent-color); color: white; }
              .avatar-manager-tab-btn:hover:not(.active) { background-color: var(--am-hover-bg); }
              .avatar-manager-btn {
                  padding: 6px 14px; border: 1px solid var(--am-border-color); border-radius: 6px;
                  background-color: transparent; color: var(--am-text-primary); cursor: pointer;
                  font-size: 13px; font-weight: 500; transition: all 0.2s; text-decoration: none;
                  display: inline-flex; align-items: center; gap: 6px;
              }
              .avatar-manager-btn:hover { background-color: var(--am-hover-bg); }
              .avatar-manager-btn.danger { border-color: var(--am-danger-color); color: var(--am-danger-color); }
              .avatar-manager-btn.danger:hover { background-color: var(--am-danger-color); color: white; }
              .avatar-manager-stats { font-size: 13px; color: var(--am-text-secondary); }
              .stats-selected { color: var(--am-accent-color); font-weight: 500; }
              .avatar-manager-body { flex: 1; overflow-y: auto; padding: 20px; }
              .avatar-manager-empty { text-align: center; padding: 60px 20px; color: var(--am-text-secondary); }
              .avatar-manager-empty-icon { font-size: 48px; margin-bottom: 16px; opacity: 0.5; }
              .avatar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
              .avatar-card {
                  border: 1px solid var(--am-border-color); border-radius: 8px; padding: 16px;
                  background-color: var(--am-bg-secondary); transition: all 0.2s; position: relative;
              }
              .avatar-card:hover { border-color: var(--am-accent-color); box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1); }
              .avatar-card-header { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
              .avatar-preview {
                  width: 48px; height: 48px; border-radius: 50%; object-fit: cover;
                  border: 2px solid var(--am-border-color); flex-shrink: 0;
                  background-color: var(--am-bg-tertiary); display: block;
              }
              .avatar-preview.loading {
                  background: linear-gradient(90deg, var(--am-bg-tertiary) 25%, var(--am-hover-bg) 50%, var(--am-bg-tertiary) 75%);
                  background-size: 200% 100%; animation: loading 1.5s infinite;
              }
              @keyframes loading {
                  0% { background-position: 200% 0; }
                  100% { background-position: -200% 0; }
              }
              .avatar-info { flex: 1; min-width: 0; padding-right: 30px; }
              .avatar-username { font-weight: 600; font-size: 14px; color: var(--am-text-primary); word-break: break-all; }
              .avatar-url, .avatar-original-url {
                  font-size: 12px; color: var(--am-text-secondary); margin-top: 4px;
                  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
              }
              .avatar-original-url { color: var(--am-text-tertiary); opacity: 0.8; }
              .avatar-actions { display: flex; gap: 8px; margin-top: 12px; }
              .avatar-actions .avatar-manager-btn { flex: 1; justify-content: center; padding: 6px 12px; font-size: 12px; }
              .avatar-card-checkbox { position: absolute; top: 12px; right: 12px; width: 18px; height: 18px; cursor: pointer; }
              .avatar-url-status { font-size: 11px; margin-top: 2px; }
              .url-status-valid { color: var(--am-accent-color); }
              .url-status-invalid { color: var(--am-danger-color); }
              .url-status-checking { color: var(--am-text-tertiary); }
	              @media (max-width: 768px) {
	                  #avatar-manager-content { width: calc(100vw - 20px); max-height: calc(100vh - 20px); min-height: 0; }
	                  .avatar-manager-toolbar { flex-direction: column; align-items: stretch; gap: 8px; }
	                  .avatar-manager-toolbar-right { justify-content: space-between; width: 100%; }
	              }
	          `;
	      }

	      createModal() {
	          this.host = document.createElement('div');
	          this.host.id = 'rua-avatar-manager-host';
	          this.host.style.cssText = [
	              'position: fixed !important',
	              'inset: 0 !important',
	              'width: 100vw !important',
	              'height: 100vh !important',
	              'z-index: 2147483647 !important',
	              'display: none',
	              'pointer-events: none',
	              'margin: 0 !important',
	              'padding: 0 !important',
	              'border: 0 !important',
	              'background: transparent !important',
	              'contain: layout style paint'
	          ].join('; ');
	          this.root = this.host;
	          if (this.host.attachShadow) {
	              try {
	                  this.root = this.host.attachShadow({ mode: 'open' });
	              } catch (error) {
	                  console.warn('Avatar manager shadow root fallback:', error);
	              }
	          }

	          const style = document.createElement('style');
	          style.textContent = this.getStyles(this.root !== this.host);
	          this.root.append(style);

	          this.modal = document.createElement('div');
	          this.modal.id = 'avatar-manager-modal';
	          this.modal.innerHTML = `
	              <div id="avatar-manager-content">
	                  <div class="avatar-manager-header">
                      <h2 class="avatar-manager-title">头像管理器</h2>
                      <button class="avatar-manager-close">&times;</button>
                  </div>
                  <div class="avatar-manager-toolbar">
                      <div class="avatar-manager-toolbar-left">
                          <div class="avatar-manager-tabs">
                              <button class="avatar-manager-tab-btn active" data-view="currentPage">当前列表</button>
                              <button class="avatar-manager-tab-btn" data-view="fullList">完整列表</button>
                          </div>
                          <button class="avatar-manager-btn" id="select-all-btn"><span>📋</span> 全选</button>
                          <button class="avatar-manager-btn" id="deselect-all-btn"><span>🔄</span> 取消</button>
                          <button class="avatar-manager-btn danger" id="restore-selected-btn"><span>↩️</span> 恢复选中</button>
                      </div>
                      <div class="avatar-manager-toolbar-right">
                          <div class="avatar-manager-stats">
                              总数: <span id="total-count">0</span> | 已选: <span id="selected-count" class="stats-selected">0</span>
                          </div>
                      </div>
	                  </div>
	                  <div class="avatar-manager-body" id="avatar-list"></div>
	              </div>`;
	          this.root.append(this.modal);
	          document.documentElement.appendChild(this.host);
	      }

	      bindEvents() {
	          this.query('.avatar-manager-close').onclick = () => this.hide();
	          this.modal.onclick = (e) => { if (e.target === this.modal) this.hide(); };
	          this.query('#select-all-btn').onclick = () => this.selectAll();
	          this.query('#deselect-all-btn').onclick = () => this.deselectAll();
	          this.query('#restore-selected-btn').onclick = () => this.restoreSelected();
	          this.queryAll('.avatar-manager-tab-btn').forEach(btn => {
	              btn.onclick = (e) => this.switchView(e.currentTarget.dataset.view);
	          });
	          document.addEventListener('keydown', (e) => {
	              if (e.key === 'Escape' && this.isOpen()) this.hide();
	          });
	      }

	      query(selector) {
	          return this.root.querySelector(selector);
	      }

	      queryAll(selector) {
	          return [...this.root.querySelectorAll(selector)];
	      }

	      isOpen() {
	          return this.host && this.host.style.display !== 'none';
	      }

	      isElementInManager(element) {
	          return Boolean(element && element.closest && element.closest('#rua-avatar-manager-host, #avatar-manager-modal'));
	      }

	      async switchView(view) {
	          if (this.currentView === view) return;
	          this.currentView = view;
	          this.queryAll('.avatar-manager-tab-btn').forEach(btn => {
	              btn.classList.toggle('active', btn.dataset.view === view);
	          });
	          await this.refresh();
	      }

	      async loadDataFromDOM() {
	          this.avatarData = {};
	          const modifiedAvatars = currentSite.getAvatarElements().filter(el => !this.isElementInManager(el));
	          for (const el of modifiedAvatars) {
	              if (!el.dataset.ruaUserName || !(el.dataset.ruaOrgSrc || el.classList.contains('rua-replaced'))) continue;

              const username = normalizeUserName(el.dataset.ruaUserName);
              if (host.includes("discord") && !isDiscordStrictUserName(username)) continue;
              const originalSrc = el.dataset.ruaOrgSrc;
              const currentSrc = (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(el))
                  ? getHiddenAvatarCurrentSrc(el)
                  : el.src;

              if (username && currentSrc) {
                  this.avatarData[username] = {
                      currentSrc: toAbsoluteURL(currentSrc),
                      originalSrc: toAbsoluteURL(originalSrc),
                      elements: this.avatarData[username]?.elements ? [...this.avatarData[username].elements, el] : [el]
                  };
              }
          }
      }

	      async loadFullListData() {
	          this.avatarData = {};
	          const storedData = sanitizeSiteAvatarValues(await getValue2(this.storageKey, {}));
	          const domOriginals = new Map();
	          const domAvatars = currentSite.getAvatarElements().filter(el => !this.isElementInManager(el));
          for (const el of domAvatars) {
              const username = normalizeUserName(el.dataset.ruaUserName);
              if (
                username &&
                el.dataset.ruaOrgSrc &&
                (!host.includes("discord") || isDiscordStrictUserName(username))
              ) {
                  domOriginals.set(username, el.dataset.ruaOrgSrc);
              }
          }

          for (const username in storedData) {
              if (Object.hasOwn(storedData, username)) {
                  this.avatarData[username] = {
                      currentSrc: toAbsoluteURL(storedData[username]),
                      originalSrc: toAbsoluteURL(domOriginals.get(username)) || null,
                      elements: []
                  };
              }
          }
      }

      async refresh() {
          this.selectedUsers.clear();
          if (this.currentView === 'fullList') {
              await this.loadFullListData();
          } else {
              await this.loadDataFromDOM();
          }
          this.renderAvatarList();
      }

	      show() {
	          this.host.style.display = 'block';
	          this.host.style.pointerEvents = 'auto';
	          if (this.currentView === 'currentPage') {
	              void this.refresh();
	          } else {
	              void this.switchView('currentPage');
	          }
	      }

	      hide() {
	          this.host.style.display = 'none';
	          this.host.style.pointerEvents = 'none';
	      }

	      renderAvatarList() {
	          const container = this.query('#avatar-list');
	          const usernames = Object.keys(this.avatarData);
	          this.query('#total-count').textContent = usernames.length;
	          this.updateSelectedCount();

          if (usernames.length === 0) {
              const emptyText = this.currentView === 'fullList'
                  ? '<h3>暂无数据</h3><p>此网站还没有任何被替换的头像记录。</p>'
                  : '<h3>暂无修改过的头像</h3><p>当前页面没有被脚本修改的头像。</p>';
              container.innerHTML = `<div class="avatar-manager-empty"><div class="avatar-manager-empty-icon">🎭</div>${emptyText}</div>`;
              return;
          }

          const grid = document.createElement('div');
          grid.className = 'avatar-grid';
          usernames.forEach(username => {
              const card = this.createAvatarCard(username, this.avatarData[username]);
              grid.appendChild(card);
          });
          container.innerHTML = '';
          container.appendChild(grid);
      }

      createAvatarCard(username, avatarInfo) {
          const card = document.createElement('div');
          card.className = 'avatar-card';
          card.dataset.username = username;

          const currentSrc = avatarInfo.currentSrc || '';
          const originalSrc = avatarInfo.originalSrc;
          const originalSrcText = originalSrc ? originalSrc : 'N/A';
          const placeholderSvg = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0OCIgaGVpZ2h0PSI0OCIgdmlld0JveD0iMCAwIDQ4IDQ4Ij48cmVjdCB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIGZpbGw9IiNlYWVhZWEiLz48cGF0aCBkPSJNMjQgM2MtOC4yNyAwLTE1IDYuNzMtMTUgMTVzMTUgMjcgMTUgMjdzLTYuNzMtMTUtMTUtMTV6bTAgMjRjLTMuMzEgMC02LTIuNjktNi02czIuNjktNiA2LTYgNiAyLjY5IDYgNi0yLjY5IDYtNiA2eiIgZmlsbD0iI2M2YzZjNiIvPjwvc3ZnPg==';

          card.innerHTML = `
              <input type="checkbox" class="avatar-card-checkbox" data-username="${username}">
              <div class="avatar-card-header">
                  <img src="${currentSrc}" alt="${username}" class="avatar-preview loading" data-original-src="${currentSrc}">
                  <div class="avatar-info">
                      <div class="avatar-username">${username}</div>
                      <div class="avatar-url" title="${currentSrc}">当前: ${currentSrc}</div>
                      <div class="avatar-original-url" title="${originalSrcText}">原始: ${originalSrcText}</div>
                      <div class="avatar-url-status url-status-checking">检查中...</div>
                  </div>
              </div>
              <div class="avatar-actions">
                  ${originalSrc ? `<button class="avatar-manager-btn" data-action="original"><span>👁️</span> 原图</button>` : ''}
                  <button class="avatar-manager-btn danger" data-action="restore"><span>↩️</span> 永久恢复</button>
              </div>
          `;

          const checkbox = card.querySelector('.avatar-card-checkbox');
          checkbox.onchange = () => this.toggleSelection(username);

          const imgPreview = card.querySelector('.avatar-preview');
          const statusDiv = card.querySelector('.avatar-url-status');

          // Enhanced image loading with validation
          const validateAndLoadImage = async (src, isOriginal = false) => {
              try {
                  if (!src) {
                      imgPreview.src = placeholderSvg;
                      statusDiv.textContent = isOriginal ? '原图: 无效' : '当前: 无效';
                      statusDiv.className = 'avatar-url-status url-status-invalid';
                      return;
                  }

                  // For data URLs, validate format first
                  if (src.startsWith('data:')) {
                      const isValid = await validateImageUrl(src);
                      if (!isValid) {
                          // Try to convert to blob URL as fallback
                          try {
                              const blobUrl = await dataUrlToBlobUrl(src);
                              imgPreview.src = blobUrl;
                              statusDiv.textContent = isOriginal ? '原图: 已转换' : '当前: 已转换';
                              statusDiv.className = 'avatar-url-status url-status-valid';
                          } catch {
                              imgPreview.src = placeholderSvg;
                              statusDiv.textContent = isOriginal ? '原图: 无效' : '当前: 无效';
                              statusDiv.className = 'avatar-url-status url-status-invalid';
                          }
                          return;
                      }
                  }

                  // Standard image loading
                  imgPreview.onload = () => {
                      imgPreview.classList.remove('loading');
                      statusDiv.textContent = isOriginal ? '原图: 有效' : '当前: 有效';
                      statusDiv.className = 'avatar-url-status url-status-valid';
                  };

                  imgPreview.onerror = () => {
                      imgPreview.classList.remove('loading');
                      imgPreview.src = placeholderSvg;
                      statusDiv.textContent = isOriginal ? '原图: 加载失败' : '当前: 加载失败';
                      statusDiv.className = 'avatar-url-status url-status-invalid';
                  };

                  imgPreview.src = src;
              } catch (error) {
                  console.error('Error validating image:', error);
                  imgPreview.src = placeholderSvg;
                  statusDiv.textContent = isOriginal ? '原图: 错误' : '当前: 错误';
                  statusDiv.className = 'avatar-url-status url-status-invalid';
              }
          };

          // Initial load
          validateAndLoadImage(currentSrc);

          const originalBtn = card.querySelector('[data-action="original"]');
          if (originalBtn) {
              originalBtn.onclick = () => {
                  if (imgPreview.dataset.originalSrc === originalSrc) {
                      imgPreview.dataset.originalSrc = currentSrc;
                      validateAndLoadImage(currentSrc);
                      originalBtn.innerHTML = `<span>👁️</span> 原图`;
                  } else {
                      imgPreview.dataset.originalSrc = originalSrc;
                      validateAndLoadImage(originalSrc, true);
                      originalBtn.innerHTML = `<span>👁️</span> 当前`;
                  }
              };
          }

          card.querySelector('[data-action="restore"]').onclick = () => this.restoreUsers([username]);
          return card;
      }

      async _updateRestoredDOMElements(usernames) {
          for (const username of usernames) {
              const elements = $$(`[data-rua-user-name="${username}"]`);
              for (const el of elements) {
                  if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(el)) {
                      clearHiddenAvatarBackground(el);
                  } else if (el.dataset.ruaOrgSrc) {
                      el.src = el.dataset.ruaOrgSrc;
                  }
                  el.removeAttribute('data-rua-org-src');
                  el.removeAttribute('data-rua-status');
              }
          }
      }

      async restoreUsers(usernames) {
          if (usernames.length === 0) return;
          const confirmMessage = `确定要永久恢复选中的 ${usernames.length} 个头像吗？此操作不可撤销。`;
          if (!confirm(confirmMessage)) return;

          try {
              for (const username of usernames) {
                  await removeAvatar(username);
              }

              await reloadCachedValues();
              await this._updateRestoredDOMElements(usernames);

              this.selectedUsers.clear();
              await this.refresh();

              showToast(`已成功恢复 ${usernames.length} 个头像`, 4000);
          } catch (error) {
              console.error('恢复头像失败:', error);
              showToast('错误: 恢复失败，请检查控制台', 5000);
          }
      }

      restoreSelected() {
          if (this.selectedUsers.size === 0) {
              showToast('请先选择要恢复的用户', 3000);
              return;
          }
          this.restoreUsers(Array.from(this.selectedUsers));
      }

      toggleSelection(username) {
          if (this.selectedUsers.has(username)) this.selectedUsers.delete(username);
          else this.selectedUsers.add(username);
          this.updateSelectedCount();
          this.updateCheckboxes();
      }

      selectAll() {
          Object.keys(this.avatarData).forEach(username => this.selectedUsers.add(username));
          this.updateCheckboxes();
          this.updateSelectedCount();
      }

      deselectAll() {
          this.selectedUsers.clear();
          this.updateCheckboxes();
          this.updateSelectedCount();
      }

	      updateCheckboxes() {
	          this.queryAll('.avatar-card-checkbox').forEach(checkbox => {
	              checkbox.checked = this.selectedUsers.has(checkbox.dataset.username);
	          });
	      }

	      updateSelectedCount() {
	          this.query('#selected-count').textContent = this.selectedUsers.size;
	      }
  }

  /************************************************************************************************************************************************
   *                                                                                                                                              *
   *                                                   END: AVATAR MANAGER INTEGRATION                                                            *
   *                                                                                                                                              *
   ************************************************************************************************************************************************/


  /**
   * ========== [ Additional CSS for Discord ] ============
   */
  var content_discord_style =
    '#rua_container .change_button{position:absolute;box-sizing:border-box;width:20px;height:20px;padding:1px;border:1px solid;cursor:pointer;color:#0d6efd;z-index:10001}#rua_container .change_button.advanced{color:#00008b;display:none}#rua_container .change_button.hide{display:none}#rua_container .change_button:active,#rua_container .change_button.active{opacity:50%;transition:all .2s}#rua_container:hover .change_button{display:block !important}#rua_container .rua_menu{position:absolute;box-sizing:border-box;min-width:160px;max-width:260px;padding:4px 0;background:#fff;border:1px solid rgba(0,0,0,.15);border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,.2);z-index:10002}#rua_container .rua_menu.hide{display:none}#rua_container .rua_menu_item{display:block;width:100%;padding:4px 8px;box-sizing:border-box;text-align:left;background:rgba(0,0,0,0);border:0;cursor:pointer;font-size:12px;line-height:1.4;color:#333}#rua_container .rua_menu_item:hover{background:#f0f0f0}#rua_container .rua_menu_item.rua_menu_close{border-top:1px solid #e5e5e5;margin-top:4px;padding-top:6px;color:#666}img.rua_fadeout{opacity:10%;transition:all 1s ease-out}.discord-style .change_button{background:#f4f4f4cc;backdrop-filter:blur(4px);border-radius:3px;border-color:#555}.discord-style .change_button.dark{background:#f4f4f4cc!important;color:#0d6efd!important}'

  var content_default =
    '#rua_container .change_button{position:absolute;box-sizing:border-box;width:20px;height:20px;padding:1px;background:#f4f4f4cc;border:1px solid;cursor:pointer;color:#0d6efd;z-index:10001}#rua_container .change_button.advanced{color:#00008b;display:none}#rua_container .change_button.hide{display:none}#rua_container .change_button:active,#rua_container .change_button.active{opacity:50%;transition:all .2s}#rua_container:hover .change_button{display:block !important}#rua_container .rua_menu{position:absolute;box-sizing:border-box;min-width:160px;max-width:260px;padding:4px 0;background:#fff;border:1px solid rgba(0,0,0,.15);border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,.2);z-index:10002}#rua_container .rua_menu.hide{display:none}#rua_container .rua_menu_item{display:block;width:100%;padding:4px 8px;box-sizing:border-box;text-align:left;background:rgba(0,0,0,0);border:0;cursor:pointer;font-size:12px;line-height:1.4;color:#333}#rua_container .rua_menu_item:hover{background:#f0f0f0}#rua_container .rua_menu_item.rua_menu_close{border-top:1px solid #e5e5e5;margin-top:4px;padding-top:6px;color:#666}img.rua_fadeout{opacity:10%;transition:all 1s ease-out}[data-replace-ugly-avatars*="v2ex.co"] #Main .header .fr a img{width:73px;height:73px}[data-replace-ugly-avatars*="v2ex.co"] td[width="48"] img{width:48px;height:48px}'

  /**
   * ========== [ Additional CSS for Telegram ] ============
   */
  var content_telegram_style =
    '#rua_container .change_button{position:absolute;box-sizing:border-box;width:20px;height:20px;padding:1px;border:1px solid;cursor:pointer;color:#0d6efd;z-index:10001}#rua_container .change_button.advanced{color:#00008b;display:none;line-height:18px;font-size:14px;padding:0}#rua_container .change_button.hide{display:none}#rua_container .change_button:active,#rua_container .change_button.active{opacity:50%;transition:all .2s}#rua_container:hover .change_button{display:block !important}#rua_container .rua_menu{position:absolute;box-sizing:border-box;min-width:160px;max-width:260px;padding:4px 0;background:#fff;border:1px solid rgba(0,0,0,.15);border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,.2);z-index:10002}#rua_container .rua_menu.hide{display:none}#rua_container .rua_menu_item{display:block;width:100%;padding:4px 8px;box-sizing:border-box;text-align:left;background:rgba(0,0,0,0);border:0;cursor:pointer;font-size:12px;line-height:1.4;color:#333}#rua_container .rua_menu_item:hover{background:#f0f0f0}#rua_container .rua_menu_item.rua_menu_close{border-top:1px solid #e5e5e5;margin-top:4px;padding-top:6px;color:#666}img.rua_fadeout{opacity:10%;transition:all 0.3s ease-out}.telegram-style .change_button{background:#f4f4f4cc;backdrop-filter:blur(4px);border-radius:3px;border-color:#555}.telegram-style .change_button.dark{background:#f4f4f4cc!important;color:#0d6efd!important}[data-replace-ugly-avatars*="telegram"] img[data-rua-user-name],[data-replace-ugly-avatars*="telegram"] img[data-rua-org-src]{width:100%;height:100%;object-fit:cover}' +
    '[data-replace-ugly-avatars*="telegram"] .Avatar.no-photo.rua-replaced .inner,[data-replace-ugly-avatars*="telegram"] .avatar.rua-replaced{background-size:cover;background-position:center;background-repeat:no-repeat}' +
    '[data-replace-ugly-avatars*="telegram"] .Avatar.no-photo.rua-replaced .inner,[data-replace-ugly-avatars*="telegram"] .avatar.rua-replaced{color:transparent !important}' +
    '[data-replace-ugly-avatars*="telegram"] div.Avatar.no-photo.rua_fadeout .inner,[data-replace-ugly-avatars*="telegram"] div.avatar.rua_fadeout{opacity:0.1;transition:opacity 0.3s ease-out}'
  var content_ui_dark =
    'html.theme-dark #rua_container .rua_menu,body.theme-dark #rua_container .rua_menu,html.dark #rua_container .rua_menu,body.dark #rua_container .rua_menu,html.dark-mode #rua_container .rua_menu,body.dark-mode #rua_container .rua_menu,html[data-theme="dark"] #rua_container .rua_menu,body[data-theme="dark"] #rua_container .rua_menu,html[data-color-scheme="dark"] #rua_container .rua_menu,body[data-color-scheme="dark"] #rua_container .rua_menu{background:#1f1f23;border-color:rgba(255,255,255,.12);box-shadow:0 2px 6px rgba(0,0,0,.45)}' +
    'html.theme-dark #rua_container .rua_menu_item,body.theme-dark #rua_container .rua_menu_item,html.dark #rua_container .rua_menu_item,body.dark #rua_container .rua_menu_item,html.dark-mode #rua_container .rua_menu_item,body.dark-mode #rua_container .rua_menu_item,html[data-theme="dark"] #rua_container .rua_menu_item,body[data-theme="dark"] #rua_container .rua_menu_item,html[data-color-scheme="dark"] #rua_container .rua_menu_item,body[data-color-scheme="dark"] #rua_container .rua_menu_item{color:#e6e6e6}' +
    'html.theme-dark #rua_container .rua_menu_item:hover,body.theme-dark #rua_container .rua_menu_item:hover,html.dark #rua_container .rua_menu_item:hover,body.dark #rua_container .rua_menu_item:hover,html.dark-mode #rua_container .rua_menu_item:hover,body.dark-mode #rua_container .rua_menu_item:hover,html[data-theme="dark"] #rua_container .rua_menu_item:hover,body[data-theme="dark"] #rua_container .rua_menu_item:hover,html[data-color-scheme="dark"] #rua_container .rua_menu_item:hover,body[data-color-scheme="dark"] #rua_container .rua_menu_item:hover{background:#2a2a2f}' +
    'html.theme-dark #rua_container .rua_menu_item.rua_menu_close,body.theme-dark #rua_container .rua_menu_item.rua_menu_close,html.dark #rua_container .rua_menu_item.rua_menu_close,body.dark #rua_container .rua_menu_item.rua_menu_close,html.dark-mode #rua_container .rua_menu_item.rua_menu_close,body.dark-mode #rua_container .rua_menu_item.rua_menu_close,html[data-theme="dark"] #rua_container .rua_menu_item.rua_menu_close,body[data-theme="dark"] #rua_container .rua_menu_item.rua_menu_close,html[data-color-scheme="dark"] #rua_container .rua_menu_item.rua_menu_close,body[data-color-scheme="dark"] #rua_container .rua_menu_item.rua_menu_close{border-top-color:#333;color:#bdbdbd}' +
    'html.theme-dark #rua_container:not(.discord-style):not(.telegram-style) .change_button,body.theme-dark #rua_container:not(.discord-style):not(.telegram-style) .change_button,html.dark #rua_container:not(.discord-style):not(.telegram-style) .change_button,body.dark #rua_container:not(.discord-style):not(.telegram-style) .change_button,html.dark-mode #rua_container:not(.discord-style):not(.telegram-style) .change_button,body.dark-mode #rua_container:not(.discord-style):not(.telegram-style) .change_button,html[data-theme="dark"] #rua_container:not(.discord-style):not(.telegram-style) .change_button,body[data-theme="dark"] #rua_container:not(.discord-style):not(.telegram-style) .change_button,html[data-color-scheme="dark"] #rua_container:not(.discord-style):not(.telegram-style) .change_button,body[data-color-scheme="dark"] #rua_container:not(.discord-style):not(.telegram-style) .change_button{background:#f4f4f4cc !important}' +
    '@media(prefers-color-scheme: dark){#rua_container .rua_menu{background:#1f1f23;border-color:rgba(255,255,255,.12);box-shadow:0 2px 6px rgba(0,0,0,.45)}#rua_container .rua_menu_item{color:#e6e6e6}#rua_container .rua_menu_item:hover{background:#2a2a2f}#rua_container .rua_menu_item.rua_menu_close{border-top-color:#333;color:#bdbdbd}#rua_container:not(.discord-style):not(.telegram-style) .change_button{background:#f4f4f4cc !important}}';
  var content_random_picker_style =
    '#rua_container .rua_random_picker{position:absolute;display:grid;grid-template-columns:repeat(5,1fr);gap:10px;padding:10px 12px;background:#f3f3f3;border:1px solid rgba(0,0,0,.08);border-radius:16px;box-shadow:0 10px 28px rgba(0,0,0,.18);z-index:10003;min-width:220px;max-width:260px}' +
    '#rua_container .rua_random_picker.hide{display:none}' +
    '#rua_container .rua_random_picker_loading,#rua_container .rua_random_picker_empty{grid-column:1 / -1;padding:8px 4px;font-size:12px;color:#666;text-align:center}' +
    '#rua_container .rua_random_picker_item{width:34px;height:34px;border:0;background:transparent;border-radius:999px;padding:0;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .12s ease,background-color .12s ease}' +
    '#rua_container .rua_random_picker_item:hover{transform:scale(1.08);background:rgba(0,0,0,.06)}' +
    '#rua_container .rua_random_picker_item:active{transform:scale(.96)}' +
    '#rua_container .rua_random_picker_item img{width:30px;height:30px;border-radius:999px;object-fit:cover;display:block}' +
    'html.theme-dark #rua_container .rua_random_picker,body.theme-dark #rua_container .rua_random_picker,html.dark #rua_container .rua_random_picker,body.dark #rua_container .rua_random_picker,html.dark-mode #rua_container .rua_random_picker,body.dark-mode #rua_container .rua_random_picker,html[data-theme="dark"] #rua_container .rua_random_picker,body[data-theme="dark"] #rua_container .rua_random_picker,html[data-color-scheme="dark"] #rua_container .rua_random_picker,body[data-color-scheme="dark"] #rua_container .rua_random_picker{background:#25272c;border-color:rgba(255,255,255,.12)}' +
    'html.theme-dark #rua_container .rua_random_picker_loading,body.theme-dark #rua_container .rua_random_picker_loading,html.dark #rua_container .rua_random_picker_loading,body.dark #rua_container .rua_random_picker_loading,html.dark-mode #rua_container .rua_random_picker_loading,body.dark-mode #rua_container .rua_random_picker_loading,html[data-theme="dark"] #rua_container .rua_random_picker_loading,body[data-theme="dark"] #rua_container .rua_random_picker_loading,html[data-color-scheme="dark"] #rua_container .rua_random_picker_loading,body[data-color-scheme="dark"] #rua_container .rua_random_picker_loading,html.theme-dark #rua_container .rua_random_picker_empty,body.theme-dark #rua_container .rua_random_picker_empty,html.dark #rua_container .rua_random_picker_empty,body.dark #rua_container .rua_random_picker_empty,html.dark-mode #rua_container .rua_random_picker_empty,body.dark-mode #rua_container .rua_random_picker_empty,html[data-theme="dark"] #rua_container .rua_random_picker_empty,body[data-theme="dark"] #rua_container .rua_random_picker_empty,html[data-color-scheme="dark"] #rua_container .rua_random_picker_empty,body[data-color-scheme="dark"] #rua_container .rua_random_picker_empty{color:#c6c8ce}' +
    'html.theme-dark #rua_container .rua_random_picker_item:hover,body.theme-dark #rua_container .rua_random_picker_item:hover,html.dark #rua_container .rua_random_picker_item:hover,body.dark #rua_container .rua_random_picker_item:hover,html.dark-mode #rua_container .rua_random_picker_item:hover,body.dark-mode #rua_container .rua_random_picker_item:hover,html[data-theme="dark"] #rua_container .rua_random_picker_item:hover,body[data-theme="dark"] #rua_container .rua_random_picker_item:hover,html[data-color-scheme="dark"] #rua_container .rua_random_picker_item:hover,body[data-color-scheme="dark"] #rua_container .rua_random_picker_item:hover{background:rgba(255,255,255,.12)}' +
    '@media(prefers-color-scheme: dark){#rua_container .rua_random_picker{background:#25272c;border-color:rgba(255,255,255,.12)}#rua_container .rua_random_picker_loading,#rua_container .rua_random_picker_empty{color:#c6c8ce}#rua_container .rua_random_picker_item:hover{background:rgba(255,255,255,.12)}}';

  /**
   * ========== [ Provide a simple toast-based error/info message ] ============
   */
  function showToast(msg, duration = 4000) {
    const existing = document.getElementById("rua_avatar_toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "rua_avatar_toast";
    toast.textContent = msg;
    toast.style.position = "fixed";
    toast.style.bottom = "20px";
    toast.style.left = "50%";
    toast.style.transform = "translateX(-50%)";
    toast.style.background = "rgba(0,0,0,0.7)";
    toast.style.color = "#fff";
    toast.style.padding = "8px 16px";
    toast.style.borderRadius = "4px";
    toast.style.zIndex = "999999";
    toast.style.fontSize = "14px";
    toast.style.maxWidth = "80%";
    toast.style.textAlign = "center";
    document.body.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, duration);
  }

  /**
   * ========== [ Enhanced Random Avatar Generation with Fallbacks ] ============
   */
  async function gmXhrGetImageAsDataURL(url) {
    return new Promise((resolve, reject) => {
      GM.xmlHttpRequest({
        method: "GET",
        url,
        responseType: "arraybuffer",
        onload: (res) => {
          if (res.status < 200 || res.status >= 300) {
            return reject(
              new Error(`GM.xmlHttpRequest failed, status: ${res.status}`)
            );
          }
          const arrayBuf = res.response;
          let binary = "";
          const bytes = new Uint8Array(arrayBuf);
          for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
          }
          const base64 = btoa(binary);
          const dataURL = `data:image/png;base64,${base64}`;
          resolve(dataURL);
        },
        onerror: (err) => {
          reject(err);
        },
      });
    });
  }

  function randomDicebearSeed() {
    return "User" + Date.now() + "-" + Math.random().toString(36).slice(2)
  }

  const preloadedAvatarsMap = {};

  async function fetchOneDicebearAvatar(style) {
    for (let attempt = 1; attempt <= 10; attempt++) {
      try {
        const diceUrl = `https://api.dicebear.com/6.x/${style}/png?seed=${randomDicebearSeed()}`
        const dataUrl = await gmXhrGetImageAsDataURL(diceUrl);
        return dataUrl;
      } catch (err) {
        if (attempt >= 10) {
          throw new Error(`All 10 attempts failed for style: ${style}`);
        }
        await sleep(300);
      }
    }
  }

  async function preloadStyleAvatars(style, count = 10) {
    preloadedAvatarsMap[style] = preloadedAvatarsMap[style] || [];
    const startTime = Date.now();
    let totalFetched = 0;

    while (preloadedAvatarsMap[style].length < count) {
      if (Date.now() - startTime > 60000) {
        console.error(`[${style}] Preload exceeded 1 min, giving up.`);
        break;
      }
      try {
        const dataUrl = await fetchOneDicebearAvatar(style);
        if (dataUrl) {
          preloadedAvatarsMap[style].push(dataUrl);
          totalFetched++;
        }
      } catch (err) {
        console.error(`[${style}] preload error: `, err);
        break;
      }
    }

    if (totalFetched < count) {
      console.log(`[${style}] Preloaded ${preloadedAvatarsMap[style].length}/${count} avatars.`);
    } else {
      console.log(`[${style}] Successfully preloaded ${count} avatars.`);
    }
  }

  async function preloadAllEnabledStyles(styleList) {
    for (const st of styleList) {
      if (!preloadedAvatarsMap[st] || preloadedAvatarsMap[st].length < 10) {
        await preloadStyleAvatars(st, 10);
      }
    }
  }

  function getPreloadedDicebearAvatar(style) {
    if (!preloadedAvatarsMap[style] || preloadedAvatarsMap[style].length === 0) {
      return null;
    }
    return preloadedAvatarsMap[style].shift() || null;
  }

  /**
   * ========== [ Enhanced Random Avatar with Parametrized Fallback ] ============
   */
  function getRandomFlipParameter(style) {
    if (style === "initials" || style === "identicon") {
      return "";
    }
    const values = [false, false, false, false, true];
    const value = values[getRandomInt(0, values.length)];
    return value ? "&flip=true" : "";
  }

  function getRandomRadiusParameter(style) {
    const values = [0, 0, 0, 10, 10, 10, 20, 20, 30, 50];
    const value = values[getRandomInt(0, values.length)];
    return value ? "&radius=" + value : "";
  }

  function getRandomBackgroundColorParameter(style) {
    const values = [
      "", "", "", "", "", "", "", "", "",
      "ffffff", "b6e3f4", "c0aede", "d1d4f9", "ffd5dc", "ffdfbf",
    ];
    let value = values[getRandomInt(0, values.length)];
    if ((style === "initials" || style === "icons") && value === "ffffff") {
      value = "";
    }
    return value ? "&backgroundColor=" + value : "";
  }

  function getRandomAvatar(prefix2, styleList) {
    const styles2 = !styleList || styleList.length === 0 ? allAvatarStyleList : styleList;
    const randomStyle = styles2[getRandomInt(0, styles2.length)];
    if (randomStyle === "ugly-avatar") {
      return getRamdomAvatar2();
    }
    if (randomStyle === "gfriends") {
      return getRamdomAvatar();
    }
    return (
      "https://api.dicebear.com/6.x/"
        .concat(randomStyle, "/svg?seed=")
        .concat(prefix2, ".")
        .concat(Date.now()) +
      getRandomFlipParameter(randomStyle) +
      getRandomRadiusParameter(randomStyle) +
      getRandomBackgroundColorParameter(randomStyle)
    );
  }

  async function getRandomDicebearDataUrl(styleList) {
    if (!styleList || styleList.length === 0) {
      styleList = ["adventurer"];
    }

    // First try preloaded avatars
    const shuffled = styleList.slice().sort(() => 0.5 - Math.random());
    for (const style of shuffled) {
      const preloaded = getPreloadedDicebearAvatar(style);
      if (preloaded) {
        return preloaded;
      }
    }

    // If no preloaded avatars, try to fetch fresh ones
    const startTime = Date.now();
    let lastErr = null;

    while (Date.now() - startTime < 60000) {
      for (const style of shuffled) {
        try {
          const dataUrl = await fetchOneDicebearAvatar(style);
          if (dataUrl) {
            return dataUrl;
          }
        } catch (err) {
          lastErr = err;
        }
      }
      await sleep(500);
    }

    // Final fallback: use parametrized URL generation
    console.warn("DiceBear dataURL fetch failed, falling back to URL generation");
    const fallbackUrl = getRandomAvatar("fallback", styleList);
    if (fallbackUrl) {
      return fallbackUrl;
    }

    console.error("All avatar generation methods failed. Last error:", lastErr);
    showToast("Failed to load random avatar. Please try later.", 6000);
    return null;
  }

  async function getUniqueRandomAvatarForUser(
    userName,
    styleList,
    maxAttempts = 24,
    reservedSources
  ) {
    const normalizedUserName = normalizeUserName(userName)
    if (!normalizedUserName) return null
    const reserved = reservedSources instanceof Set ? reservedSources : null
    for (let i3 = 0; i3 < maxAttempts; i3++) {
      const dataUrl = await getRandomDicebearDataUrl(styleList)
      if (!dataUrl) continue
      if (reserved && reserved.has(dataUrl)) continue
      if (isAvatarAssignableToUser(normalizedUserName, dataUrl)) {
        if (reserved) reserved.add(dataUrl)
        return dataUrl
      }
    }
    return null
  }

  /**
   * ========== [ Original random avatar data fetching (preserved) ] ============
   */
  function getRandomInt(min, max) {
    min = Math.ceil(min)
    max = Math.floor(max)
    return Math.floor(Math.random() * (max - min)) + min
  }
  var cachedData
  function getRamdomAvatar() {
    if (cachedData && cachedData.length > 0) {
      let avatar = cachedData[getRandomInt(0, cachedData.length)]
      avatar = encodeURIComponent(avatar).replaceAll("%2F", "/")
      return "https://wsrv.nl/?url=cdn.jsdelivr.net/gh/gfriends/gfriends@master/Content/"
        .concat(avatar, "&w=96&h=96&dpr=2&fit=cover&a=focal&fpy=0.35&output=webp")
    }
    setTimeout(initRamdomAvatar)
  }
  var retryCount = 0
  async function fetchRamdomAvatar() {
    const url =
      "https://cdn.jsdelivr.net/gh/utags/random-avatars@2025021816/public/gfriends-"
      .concat(getRandomInt(1, 101), ".json")
    try {
      const response = await fetch(url)
      if (response.status === 200) {
        return await response.json()
      }
    } catch (error) {
      console.error(error)
      retryCount++
      if (retryCount < 3) {
        await sleep(1e3)
        return fetchRamdomAvatar()
      }
    }
  }
  var storageKey2 = "gfriendsData"
  void registerStorageKey(storageKey2)
  async function initRamdomAvatar() {
    if (cachedData && cachedData.length > 0) {
      return
    }
    const data = await getValue2(storageKey2)
    if (data && Array.isArray(data) && data.length > 0) {
      cachedData = data
      setTimeout(async () => {
        const data2 = await fetchRamdomAvatar()
        if (data2) {
          await setValue2(storageKey2, data2)
        }
      }, 1e3 * 60)
    } else {
      const data2 = await fetchRamdomAvatar()
      if (data2) {
        cachedData = data2
        await setValue2(storageKey2, data2)
      }
    }
  }
  var cachedData2
  function getRamdomAvatar2() {
    if (cachedData2 && cachedData2.length > 0) {
      const avatar = cachedData2[getRandomInt(0, cachedData2.length)]
      return "https://cdn.jsdelivr.net/gh/utags/ugly-avatar-generated@main/"
        .concat(avatar)
    }
    setTimeout(initRamdomAvatar2)
  }
  var retryCount2 = 0
  async function fetchRamdomAvatar2() {
    const url =
      "https://cdn.jsdelivr.net/gh/utags/random-avatars@2025021816/public/ugly-avatar/ugly-avatar-"
      .concat(getRandomInt(1, 11), ".json")
    try {
      const response = await fetch(url)
      if (response.status === 200) {
        return await response.json()
      }
    } catch (error) {
      console.error(error)
      retryCount2++
      if (retryCount2 < 3) {
        await sleep(1e3)
        return fetchRamdomAvatar2()
      }
    }
  }
  var storageKey3 = "uglyAvatarData"
  void registerStorageKey(storageKey3)
  async function initRamdomAvatar2() {
    if (cachedData2 && cachedData2.length > 0) {
      return
    }
    const data = await getValue2(storageKey3)
    if (data && Array.isArray(data) && data.length > 0) {
      cachedData2 = data
      setTimeout(async () => {
        const data2 = await fetchRamdomAvatar2()
        if (data2) {
          await setValue2(storageKey3, data2)
        }
      }, 1e3 * 60)
    } else {
      const data2 = await fetchRamdomAvatar2()
      if (data2) {
        cachedData2 = data2
        await setValue2(storageKey3, data2)
      }
    }
  }

  /**
   * ========== [ All DiceBear styles that might be used ] ============
   */
  var styles = [
    "adventurer", "adventurer-neutral", "avataaars", "avataaars-neutral", "big-ears", "big-ears-neutral", "big-smile", "bottts", "bottts-neutral",
    "croodles", "croodles-neutral", "fun-emoji", "icons", "identicon", "initials", "lorelei", "lorelei-neutral", "micah", "miniavs",
    "notionists", "notionists-neutral", "open-peeps", "personas", "pixel-art", "pixel-art-neutral", "shapes", "thumbs", "ugly-avatar", "gfriends",
  ]
  var allAvatarStyleList = styles

  var changeIcon =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-arrow-repeat" viewBox="0 0 16 16">\n<path d="M11.534 7h3.932a.25.25 0 0 1 .192.41l-1.966 2.36a.25.25 0 0 1-.384 0l-1.966-2.36a.25.25 0 0 1 .192-.41zm-11 2h3.932a.25.25 0 0 0 .192-.41L2.692 6.23a.25.25 0 0 0-.384 0L.342 8.59A.25.25 0 0 0 .534 9z"/>\n<path fill-rule="evenodd" d="M8 3c-1.552 0-2.94.707-3.857 1.818a.5.5 0 1 1-.771-.636A6.002 6.002 0 0 1 13.917 7H12.9A5.002 5.002 0 0 0 8 3zM3.1 9a5.002 5.002 0 0 0 8.757 2.182.5.5 0 1 1 .771.636A6.002 6.002 0 0 1 2.083 9H3.1z"/>\n</svg>'

  var messages14 = {
    "settings.enableCurrentSite": "Enable for the current site",
    "settings.autoReplaceAll": "Automatically replace all avatars",
    "settings.autoReplaceAll.confirm":
      "Are you sure you want to automatically replace all avatars?",
    "settings.exportConfig": "Export settings",
    "settings.exportConfig.done": "Config file downloaded",
    "settings.exportConfig.failed": "Failed to export config",
    "settings.importConfig": "Import settings",
    "settings.importConfig.confirm":
      "Import will overwrite current settings for this site. Continue?",
    "settings.importConfig.confirmAll":
      "Import will overwrite all stored data for this script. Continue?",
    "settings.importConfig.diffSite":
      "Config is for {1}. Import into {2}?",
    "settings.importConfig.invalid": "Invalid config file",
    "settings.importConfig.done": "Config imported!",
    "settings.clearData": "Clear the replaced avatar data",
    "settings.clearData.confirm":
      "Are you sure you want to delete all replaced avatar data?",
    "settings.clearData.done": "Done!",
    "settings.title": "Replace Ugly Avatars",
    "settings.information":
      "After changing the settings, reload the page to take effect",
    "settings.report": "Report and Issue...",
    "alert.needsSelectOneAavatar":
      "At least one avatar style needs to be enabled",
    "prompt.enterAvatarLink": "Please enter the avatar link",
    "popup.settings": "Settings",
    "menu.randomAvatar": "Random avatar",
    "menu.randomAvatarPickerLoading": "Loading random avatars...",
    "menu.randomAvatarPickerEmpty": "No available random avatars",
    "menu.customAvatarUrl": "Custom avatar URL",
    "menu.pasteImage": "Paste image",
    "menu.toggleOriginalAvatar": "Toggle original avatar",
    "menu.restoreAndClear": "Restore and clear record",
    "menu.close": "Close",
  }
  var en_default2 = messages14
  var messages15 = {
    "settings.enableCurrentSite": "在当前网站启用",
    "settings.autoReplaceAll":
      "自动替换全部头像",
    "settings.autoReplaceAll.confirm":
      "确定要自动替换全部头像吗？",
    "settings.exportConfig": "导出配置",
    "settings.exportConfig.done": "配置文件已下载",
    "settings.exportConfig.failed": "导出失败",
    "settings.importConfig": "导入配置",
    "settings.importConfig.confirm":
      "导入会覆盖当前网站的设置，继续吗？",
    "settings.importConfig.confirmAll":
      "导入将覆盖此脚本的全部本地数据，继续吗？",
    "settings.importConfig.diffSite":
      "此配置来自 {1}，要导入到 {2} 吗？",
    "settings.importConfig.invalid": "配置文件无效",
    "settings.importConfig.done": "配置导入完成！",
    "settings.clearData":
      "清空被替换的头像数据",
    "settings.clearData.confirm":
      "确定要删除所有被替换的头像数据吗？",
    "settings.clearData.done": "删除完毕!",
    "settings.title": "送你个头像吧",
    "settings.information":
      "更改设置后，重新加载页面即可生效",
    "settings.report": "反馈问题",
    "alert.needsSelectOneAavatar":
      "至少需要启用一种头像风格",
    "prompt.enterAvatarLink": "请输入头像链接",
    "popup.settings": "设置",
    "menu.randomAvatar": "随机头像",
    "menu.randomAvatarPickerLoading": "正在加载随机头像...",
    "menu.randomAvatarPickerEmpty": "暂无可用随机头像",
    "menu.customAvatarUrl": "自定义头像链接",
    "menu.pasteImage": "粘贴图片",
    "menu.toggleOriginalAvatar":
      "临时切换原始头像",
    "menu.restoreAndClear":
      "恢复原头像并清除记录",
    "menu.close": "关闭",
  }
  var zh_cn_default2 = messages15
  var availableLocales2 =
    /** @type {const} */
    ["en", "zh"]
  initAvailableLocales(availableLocales2)
  var localeMap2 = {
    zh: zh_cn_default2,
    "zh-cn": zh_cn_default2,
    en: en_default2,
  }
  var i2 = initI18n(localeMap2, getPrefferedLocale())
  function resetI18n2(locale) {
    i2 = initI18n(localeMap2, locale || getPrefferedLocale())
  }
  function getAvailableLocales() {
    return availableLocales2
  }

  /**
   * ========== [ Site Adapters ] ============
   */
  function getUserName(element) {
    if (!element) {
      return
    }
    const userNameElement = element.closest('a[href*="/member/"]')
    if (userNameElement) {
      const userName = (/member\/(\w+)/.exec(userNameElement.href) || [])[1]
      if (userName) {
        return userName.toLowerCase()
      }
      return
    }
    // Fallback for elements not wrapped in a link
    if (element.parentElement) {
        return getUserName(element.parentElement)
    }
    return;
  }

  function getElementFingerprint(element, maxDepth = 6) {
    if (!element || typeof element !== "object") return ""
    const parts = []
    let current = element
    for (let i3 = 0; i3 < maxDepth && current; i3++) {
      if (!(current instanceof Element)) break
      let part = current.tagName ? current.tagName.toLowerCase() : "node"
      if (current.id) {
        part += `#${current.id}`
      }
      const parent = current.parentElement
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          (child) => child.tagName === current.tagName
        )
        const index = siblings.indexOf(current)
        if (index >= 0) part += `:${index}`
      }
      parts.push(part)
      current = current.parentElement
    }
    return parts.join(">")
  }

  function buildDeterministicFallbackUserName(prefix, element) {
    const safePrefix =
      normalizeUserName(prefix).replace(/[^a-z0-9_]+/g, "_") || "user"
    const sources = []
    const attrs = [
      "src",
      "alt",
      "title",
      "aria-label",
      "data-peer-id",
      "data-list-item-id",
    ]
    for (const attr of attrs) {
      const value = getAttribute(element, attr)
      if (value) sources.push(`${attr}=${value}`)
    }
    const anchor = element.closest
      ? element.closest("[data-peer-id],[data-list-item-id],[id]")
      : null
    if (anchor) {
      if (anchor.id) {
        sources.push(`id=${anchor.id}`)
      }
      const peerId = getAttribute(anchor, "data-peer-id")
      if (peerId) {
        sources.push(`peer=${peerId}`)
      }
      const listItemId = getAttribute(anchor, "data-list-item-id")
      if (listItemId) {
        sources.push(`item=${listItemId}`)
      }
    }
    sources.push(getElementFingerprint(element))
    const fingerprint = sources.filter(Boolean).join("|")
    return `${safePrefix}_${hashString(fingerprint || safePrefix)}`
  }

  function getClosestAttributeWithinDepth(element, attrName, maxDepth = 6) {
    let current = element instanceof Element ? element : null
    for (let depth = 0; depth < maxDepth && current; depth++) {
      const value = getAttribute(current, attrName)
      if (value) return value
      current = current.parentElement
    }
    return ""
  }

  function normalizeDiscordUserId(value) {
    if (value === void 0 || value === null) return ""
    const userId = String(value).trim()
    return /^\d{17,20}$/.test(userId) ? userId : ""
  }

  function isDiscordStrictUserName(userName) {
    return Boolean(normalizeDiscordUserId(userName))
  }

  function getDiscordUserIdFromAvatarSource(value) {
    if (typeof value !== "string" || !value) return ""
    const guildMemberAvatarMatch = value.match(
      /(?:^|\/)guilds\/\d{17,20}\/users\/(\d{17,20})\/avatars\//
    )
    if (guildMemberAvatarMatch && guildMemberAvatarMatch[1]) {
      return normalizeDiscordUserId(guildMemberAvatarMatch[1])
    }
    const userAvatarMatch = value.match(/(?:^|\/)avatars\/(\d{17,20})\//)
    return userAvatarMatch && userAvatarMatch[1]
      ? normalizeDiscordUserId(userAvatarMatch[1])
      : ""
  }

  function getDiscordUserIdFromAvatarSources(element) {
    if (!element || !(element instanceof Element)) return ""
    const sources = [
      element.dataset && element.dataset.ruaOrgSrc,
      getAttribute(element, "data-rua-org-src"),
      element.currentSrc,
      element.src,
      getAttribute(element, "src"),
      getAttribute(element, "data-src"),
      getAttribute(element, "srcset"),
    ]
    for (const source of sources) {
      const userId = getDiscordUserIdFromAvatarSource(source)
      if (userId) return userId
    }
    return ""
  }

  function getDiscordUserIdFromMessageUserNameToken(value) {
    if (typeof value !== "string" || !value) return ""
    const match = value.match(/\bmessage-username-(\d{17,20})\b/)
    return match && match[1] ? normalizeDiscordUserId(match[1]) : ""
  }

  function getDiscordMessageElement(element) {
    if (!element || !(element instanceof Element) || !element.closest) return null
    return element.closest(
      '[aria-labelledby*="message-username-"],[role="article"],li[role="listitem"],[id^="chat-messages-"]'
    )
  }

  function getDiscordUserIdFromMessageContext(element) {
    const messageElement = getDiscordMessageElement(element)
    if (!messageElement) return ""

    let current = element
    for (let depth = 0; depth < 10 && current; depth++) {
      const id = getDiscordUserIdFromMessageUserNameToken(current.id)
      if (id) return id
      const labelledBy = getDiscordUserIdFromMessageUserNameToken(
        getAttribute(current, "aria-labelledby")
      )
      if (labelledBy) return labelledBy
      const describedBy = getDiscordUserIdFromMessageUserNameToken(
        getAttribute(current, "aria-describedby")
      )
      if (describedBy) return describedBy
      if (current === messageElement) break
      current = current.parentElement
    }

    const usernameElement = messageElement.querySelector(
      '[id^="message-username-"]'
    )
    return usernameElement
      ? getDiscordUserIdFromMessageUserNameToken(usernameElement.id)
      : ""
  }

  function normalizeTelegramPeerId(value) {
    if (value === void 0 || value === null) return ""
    const peerId = String(value).trim()
    return /^-?\d+$/.test(peerId) ? peerId.toLowerCase() : ""
  }

  function getTelegramPeerIdFromElement(element) {
    if (!element || !(element instanceof Element)) return ""
    return normalizeTelegramPeerId(getAttribute(element, "data-peer-id"))
  }

  function isTelegramStrictUserName(userName) {
    return /^telegram_-?\d+$/.test(normalizeUserName(userName))
  }

  function isTelegramPeerCarrier(element) {
    if (!element || !(element instanceof Element)) return false
    const className = String(element.className || "").toLowerCase()
    return (
      className.includes("avatar") ||
      className.includes("chat-info") ||
      className.includes("profile-photo") ||
      className.includes("profile-avatar") ||
      className.includes("message-avatar") ||
      className.includes("message") ||
      className.includes("bubble") ||
      className.includes("sender-group") ||
      className.includes("bubbles-group") ||
      className.includes("bubbles-group-avatar") ||
      className.includes("listitem") ||
      className.includes("list-item")
    )
  }

  function isTelegramPeerSearchBoundary(element) {
    if (!element || !(element instanceof Element)) return false
    const className = String(element.className || "").toLowerCase()
    const id = String(element.id || "").toLowerCase()
    return (
      id === "column-center" ||
      id === "column-left" ||
      id === "column-right" ||
      className.includes("messages-container") ||
      className.includes("messages-layout") ||
      className.includes("history") ||
      className.includes("conversation") ||
      className.includes("middle-column") ||
      className.includes("left-column") ||
      className.includes("right-column") ||
      className === "chat" ||
      className.split(/\s+/).includes("chat")
    )
  }

  function getTelegramStrictPeerId(element) {
    if (!element || !(element instanceof Element)) return ""
    const directPeerId = getTelegramPeerIdFromElement(element)
    if (directPeerId) return directPeerId

    const avatarCarrier = element.closest(
      '.Avatar[data-peer-id],.avatar[data-peer-id],.avatar-like[data-peer-id],[class*="avatar" i][data-peer-id]'
    )
    const avatarPeerId = getTelegramPeerIdFromElement(avatarCarrier)
    if (avatarPeerId) return avatarPeerId

    let current = element.parentElement
    for (let depth = 0; depth < 16 && current; depth++) {
      if (isTelegramSymbolMenuElement(current)) return ""
      const peerId = getTelegramPeerIdFromElement(current)
      if (peerId) {
        if (isTelegramPeerCarrier(current) || !isTelegramPeerSearchBoundary(current)) {
          return peerId
        }
        return ""
      }
      if (isTelegramPeerSearchBoundary(current) && !isTelegramPeerCarrier(current)) return ""
      current = current.parentElement
    }
    return ""
  }

  function getTelegramStrictUserName(element) {
    const peerId = getTelegramStrictPeerId(element)
    return peerId ? `telegram_${peerId}` : ""
  }

  function getTelegramAvatarIdentityKey(element) {
    if (!element || !(element instanceof Element)) return ""
    const peerId = getTelegramStrictPeerId(element)
    return peerId ? `peer=${peerId}` : ""
  }

  function isTelegramSymbolMenuElement(element) {
    return Boolean(
      element &&
        element.closest &&
        element.closest(".Menu.SymbolMenu")
    )
  }

  var site_v2ex = {
    matches: /v2ex\.com$|^v2hot\.|v2ex\.co$/,
    getAvatarElements() {
      return $$('.avatar,a[href*="/member/"] img')
    },
    getUserName,
  }

  var site_linuxdo = {
    matches: /^(linux\.do|meta\.appinn\.net)$/,
    getAvatarElements() {
      return $$(
        [
          'img.avatar', // More generic selector for Discourse
          'img[src*="/user_avatar/"]', 'img[src*="/letter_avatar_proxy/"]',
          'img[src*="/letter_avatar/"]', 'img[data-rua-org-src]',
        ].join(",")
      )
    },
    /**
     * [FIXED] Enhanced getUserName for linux.do (Discourse)
     * Makes username detection more robust by adding a fallback.
     * It first tries to parse the src, if that fails (e.g., src not loaded yet),
     * it tries to find the username from the parent anchor tag's href.
     */
    getUserName(element) {
      // First attempt: Parse from src (original method)
      const src = getAttribute(element, "data-rua-org-src") || getAttribute(element, "src")
      if (src) {
          if (src.includes("letter_avatar_proxy")) {
            const name = src.match(/letter_avatar_proxy\/v4\/letter\/(\w\/[^/]+)/);
            if(name && name[1]) return name[1].toLowerCase();
          }
          if (src.includes("letter_avatar/")) {
            const name = src.match(/letter_avatar\/(\w+)/);
            if(name && name[1]) return name[1].toLowerCase();
          }
          const nameMatch = src.match(/user_avatar\/[^/]+\/([^/]+)/);
          if (nameMatch && nameMatch[1]) {
            return nameMatch[1].toLowerCase();
          }
      }

      // Second attempt (Fallback): Find parent <a> and parse from href
      const parentLink = element.closest('a[href^="/u/"]');
      if (parentLink) {
          const href = getAttribute(parentLink, 'href');
          const nameMatch = href.match(/\/u\/([^/]+)/);
          if (nameMatch && nameMatch[1]) {
              return nameMatch[1].toLowerCase();
          }
      }
      return;
    },
  }

  const discordSite = {
    matches: /discord\.com$/,
    getAvatarElements() {
      return $$(
        [
          'img[class*="avatar"]', 'foreignObject[mask*="url(#"] > div > img',
          'img[src*="cdn.discordapp.com/avatars/"]', 'img[data-rua-org-src]'
        ].join(',')
      );
    },
    getUserName(element) {
      if (!element || !(element instanceof Element)) return ""
      const cachedUserId = normalizeDiscordUserId(
        element.dataset && element.dataset.ruaUserName
      )
      if (cachedUserId) return cachedUserId
      const avatarSourceUserId = getDiscordUserIdFromAvatarSources(element)
      if (avatarSourceUserId) return avatarSourceUserId
      return getDiscordUserIdFromMessageContext(element)
    },
  };

  const telegramSite = {
    matches: /web\.telegram\.org$/,
    getAvatarElements() {
      const avatars = $$(
        'div.Avatar img, div.Avatar.no-photo, div.chat-info .Avatar img, div.message-avatar-container .Avatar img,' +
        'div.chat-info .profile-photo-avatar img, div.ProfilePhoto img, div.profile-avatar img, img[class*="avatar" i],' +
        'div.avatar, div.avatar-like, img[data-rua-org-src], div.Avatar.rua-replaced, div.avatar.rua-replaced'
      );
      return avatars.filter((avatar) => {
        if (isTelegramSymbolMenuElement(avatar)) return false;
        if (
          avatar.tagName !== "IMG" &&
          avatar.matches &&
          avatar.matches("div.avatar,div.avatar-like") &&
          avatar.querySelector('img.avatar-photo,img[class*="avatar" i],img[src]')
        ) {
          return false;
        }
        return true;
      });
    },
    getUserName(element) {
      return getTelegramStrictUserName(element);
    },
    isHiddenAvatar(element) {
      return Boolean(
        element &&
          element.classList &&
          (element.classList.contains('no-photo') ||
            (element.matches &&
              element.matches('div.avatar,div.avatar-like') &&
              getTelegramStrictPeerId(element) &&
              !element.querySelector('img.avatar-photo,img[class*="avatar" i],img[src]')))
      );
    },
    getPeerColorClass(element) {
      if (!element || !element.classList) return null;
      return Array.from(element.classList).find(cls => cls.startsWith('peer-color-')) || null;
    }
  };

  var sites = [ site_v2ex, site_linuxdo, discordSite, telegramSite ]
  var defaultSite = {
    matches: /.*/,
    getAvatarElements() { return [] },
    getUserName(element) { return "" },
  }

  function matchedSite(hostname2) {
    for (const s of sites) {
      if (s.matches.test(hostname2)) return s
    }
    return defaultSite
  }

  var hostname = location.hostname
  var currentSite = matchedSite(hostname)
  var host = location.host
  var storageKey4 = host.includes("v2ex")
    ? "avatar:v2ex.com" : host.includes("discord")
    ? "avatar:discord.com" : host.includes("telegram")
    ? "avatar:telegram.org" : "avatar:"+host
  // Legacy global keys kept only for backward-compatible migration.
  var storageKey5 = globalAvatarUserMapKey
  var storageKey6 = globalAvatarIndexKey
  void registerStorageKey(storageKey4)

  var globalSiteScope = host.includes("v2ex")
    ? "v2ex.com"
    : host.includes("discord")
    ? "discord.com"
    : host.includes("telegram")
    ? "telegram.org"
    : host

  function asPlainObject(value) {
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {}
  }

  function normalizeUserName(userName) {
    if (typeof userName !== "string") return ""
    return userName.trim().toLowerCase()
  }

  function hashString(value) {
    let hash = 2166136261
    const text = String(value || "")
    for (let i3 = 0; i3 < text.length; i3++) {
      hash ^= text.charCodeAt(i3)
      hash +=
        (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)
    }
    return (hash >>> 0).toString(16).padStart(8, "0")
  }

  function findAvatarOwnerInValues(values, src, skipUserName) {
    for (const [userName, avatarSrc] of Object.entries(values)) {
      if (userName === skipUserName || avatarSrc !== src) continue
      return userName
    }
    return ""
  }

  function sanitizeSiteAvatarValues(values) {
    return sanitizeAvatarValues(values, {
      strictDiscord: host.includes("discord"),
    })
  }

  function sanitizeDiscordAvatarValues(values) {
    return sanitizeAvatarValues(values, { strictDiscord: true })
  }

  function sanitizeStorageValueForKey(key, value) {
    if (key !== "avatar:discord.com") return value
    const parsedValue =
      typeof value === "string" ? safeJsonParse(value, {}) : value
    const sanitized = sanitizeDiscordAvatarValues(parsedValue)
    return typeof value === "string" ? JSON.stringify(sanitized) : sanitized
  }

  function isAllowedCurrentSiteUserName(userName) {
    return !host.includes("discord") || isDiscordStrictUserName(userName)
  }

  function sanitizeAvatarValues(values, options = {}) {
    const normalizedValues = asPlainObject(values)
    const sanitized = {}
    const used = new Set()
    for (const [userNameRaw, src] of Object.entries(normalizedValues)) {
      if (typeof src !== "string" || !src) continue
      const userName = normalizeUserName(userNameRaw)
      if (!userName) continue
      if (options.strictDiscord && !isDiscordStrictUserName(userName)) continue
      if (used.has(src)) continue
      sanitized[userName] = src
      used.add(src)
    }
    return sanitized
  }

  function getCurrentSiteAvatarSources(values) {
    const sources = new Set()
    for (const src of Object.values(values)) {
      if (typeof src !== "string" || !src) continue
      sources.add(src)
    }
    return sources
  }

  async function mergeLegacyGlobalSiteValues(siteValues) {
    const mergedValues = __spreadValues({}, siteValues)
    const prefix = `${globalSiteScope}:`
    const legacyGlobalValues = asPlainObject(await getValue2(storageKey5, {}))
    const remainingGlobalValues = {}
    let hasScopedLegacyValues = false
    for (const [userId, src] of Object.entries(legacyGlobalValues)) {
      if (!userId.startsWith(prefix)) {
        remainingGlobalValues[userId] = src
        continue
      }
      hasScopedLegacyValues = true
      if (typeof src !== "string" || !src) continue
      const userName = normalizeUserName(userId.slice(prefix.length))
      if (!userName || Object.hasOwn(mergedValues, userName)) continue
      const ownerId = findAvatarOwnerInValues(mergedValues, src, userName)
      if (ownerId) continue
      mergedValues[userName] = src
    }
    if (hasScopedLegacyValues) {
      await setValue2(storageKey5, remainingGlobalValues)
    }
    return mergedValues
  }

  var cachedValues = {}

  async function persistSiteState(siteValues) {
    const sanitized = sanitizeSiteAvatarValues(siteValues)
    if (!deepEqual(cachedValues, sanitized)) {
      await setValue2(storageKey4, sanitized)
    }
    cachedValues = sanitized
  }

  function isAvatarAssignableToUser(userName, src) {
    const normalizedUserName = normalizeUserName(userName)
    if (!normalizedUserName || typeof src !== "string" || !src) return false
    if (!isAllowedCurrentSiteUserName(normalizedUserName)) return false
    const ownerId = findAvatarOwnerInValues(
      cachedValues,
      src,
      normalizedUserName
    )
    return !ownerId
  }

  async function saveAvatar(userName, src) {
    const normalizedUserName = normalizeUserName(userName)
    if (!normalizedUserName || typeof src !== "string" || !src) {
      return false
    }
    if (!isAllowedCurrentSiteUserName(normalizedUserName)) return false
    const ownerId = findAvatarOwnerInValues(cachedValues, src, normalizedUserName)
    if (ownerId) {
      return false
    }
    const nextSiteValues = __spreadValues({}, cachedValues)
    nextSiteValues[normalizedUserName] = src
    await persistSiteState(nextSiteValues)
    clearTemporaryOriginalByUserName(normalizedUserName)

    if (host.includes("telegram")) {
      const avatars = currentSite.getAvatarElements()
      const currentAvatarTarget = resolveAvatarActionTarget(currentTarget)
      for (const avatar of avatars) {
        if (
          avatar === currentTarget ||
          avatar === currentAvatarTarget ||
          (currentTarget &&
            avatar instanceof Element &&
            currentTarget instanceof Element &&
            currentTarget.contains(avatar))
        ) {
          continue
        }
        const avatarUserName = normalizeUserName(
          avatar.dataset.ruaUserName || currentSite.getUserName(avatar)
        )
        if (avatarUserName === normalizedUserName) {
          clearTemporaryOriginalState(avatar)
          if (currentSite.isHiddenAvatar(avatar)) {
            changeHiddenAvatar(avatar, src, false)
          } else {
            changeAvatar(avatar, src, false)
          }
        }
      }
    }
    return true
  }

  async function removeAvatar(userName) {
    const normalizedUserName = normalizeUserName(userName)
    if (!normalizedUserName) return
    if (!Object.hasOwn(cachedValues, normalizedUserName)) return
    const nextSiteValues = __spreadValues({}, cachedValues)
    delete nextSiteValues[normalizedUserName]
    await persistSiteState(nextSiteValues)
    clearTemporaryOriginalByUserName(normalizedUserName)
  }

  async function saveAvatars(newValues) {
    const values = asPlainObject(newValues)
    const nextSiteValues = __spreadValues({}, cachedValues)
    const changedUsers = new Set()
    for (const [userNameRaw, src] of Object.entries(values)) {
      if (typeof src !== "string" || !src) continue
      const userName = normalizeUserName(userNameRaw)
      if (!userName) continue
      if (!isAllowedCurrentSiteUserName(userName)) continue
      const ownerId = findAvatarOwnerInValues(nextSiteValues, src, userName)
      if (ownerId) continue
      nextSiteValues[userName] = src
      changedUsers.add(userName)
    }
    await persistSiteState(nextSiteValues)
    changedUsers.forEach((userName) => {
      clearTemporaryOriginalByUserName(userName)
    })
  }

  async function clearAvatarData() {
    await persistSiteState({})
    for (const avatar of currentSite.getAvatarElements()) {
      clearTemporaryOriginalState(avatar)
    }
  }

  async function reloadCachedValues() {
    const localRaw = sanitizeSiteAvatarValues(await getValue2(storageKey4, {}))
    const mergedValues = await mergeLegacyGlobalSiteValues(localRaw)
    await persistSiteState(mergedValues)
  }

  function getChangedAavatar(userName) {
    const normalizedUserName = normalizeUserName(userName)
    if (!normalizedUserName) return void 0
    return cachedValues[normalizedUserName]
  }

  async function initStorage(options) {
    const onStorageChange = async () => {
      await reloadCachedValues()
      if (options && typeof options.avatarValueChangeListener === "function") {
        options.avatarValueChangeListener()
      }
    }
    addValueChangeListener2(storageKey4, onStorageChange)
    // Keep listening to legacy global map to auto-merge old data if present.
    addValueChangeListener2(storageKey5, onStorageChange)
    await reloadCachedValues()
    console.log("Replaced avatars count:", Object.keys(cachedValues).length)
  }

  /**
   * ========== [ Settings Table & Config ] ============
   */
  var host2 = location.host
  var suffix = host2.includes("v2ex") ? "" : host2.includes("discord") ? "_discord" : host2.includes("telegram") ? "_telegram" : "_"+host2
  var isEnabledByDefault = () => !host2.includes("xxxxxxxx")

  function isObjectLike(value) {
    return value && typeof value === "object" && !Array.isArray(value)
  }

  function looksLikeSettings(value) {
    if (!isObjectLike(value)) return false
    return Object.keys(value).some((key) =>
      key === "locale" ||
      key.startsWith("style-") ||
      key.startsWith("enableCurrentSite_") ||
      key.startsWith("autoReplaceAll")
    )
  }

  async function buildExportConfig() {
    const storageKeys = await listAllStorageKeys()
    const storage = {}
    for (const key of storageKeys) {
      const value = await getValue(key)
      if (value !== void 0) {
        storage[key] = value
      }
    }
    const settingsData = (await getValue2(storageKey)) || {}
    const avatarData = (await getValue2(storageKey4)) || {}
    const scriptVersion =
      typeof GM !== "undefined" && GM.info && GM.info.script
        ? GM.info.script.version || ""
        : ""
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      scriptVersion,
      host: host2,
      storageKey: storageKey4,
      settings: settingsData,
      avatarData,
      storage,
    }
  }

  function formatExportFilename(date) {
    const pad2 = (value) => String(value).padStart(2, "0")
    const year = date.getFullYear()
    const month = pad2(date.getMonth() + 1)
    const day = pad2(date.getDate())
    const hours = pad2(date.getHours())
    const minutes = pad2(date.getMinutes())
    const seconds = pad2(date.getSeconds())
    return `[RUAP]「${year}-${month}-${day}」「${hours}:${minutes}:${seconds}」.json`
  }

  async function exportConfig() {
    try {
      const payload = await buildExportConfig()
      const text = JSON.stringify(payload, null, 2)
      const filename = formatExportFilename(new Date())
      const blob = new Blob([text], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const link = doc.createElement("a")
      link.href = url
      link.download = filename
      link.style.display = "none"
      const parent = doc.body || doc.documentElement
      if (parent) parent.appendChild(link)
      link.click()
      setTimeout(() => {
        URL.revokeObjectURL(url)
        link.remove()
      }, 0)
      showToast(i2("settings.exportConfig.done"), 3000)
    } catch (error) {
      console.error("Export config failed:", error)
      showToast(i2("settings.exportConfig.failed"), 4000)
    }
  }

  function pickConfigFile() {
    return new Promise((resolve) => {
      const input = doc.createElement("input")
      input.type = "file"
      input.accept = "application/json,.json"
      input.style.display = "none"
      input.onchange = () => {
        const file = input.files && input.files[0]
        if (!file) {
          input.remove()
          resolve(null)
          return
        }
        const reader = new FileReader()
        reader.onload = () => {
          input.remove()
          resolve(reader.result ? String(reader.result) : null)
        }
        reader.onerror = () => {
          input.remove()
          resolve(null)
        }
        reader.readAsText(file)
      }
      const parent = doc.body || doc.documentElement
      if (parent) parent.appendChild(input)
      input.click()
    })
  }

  async function importConfig() {
    const text = await pickConfigFile()
    if (text === null) return
    const normalizedText = String(text).replace(/^\uFEFF/, "").trim()
    if (!normalizedText) {
      showToast(i2("settings.importConfig.invalid"), 4000)
      return
    }
    let data
    try {
      data = JSON.parse(normalizedText)
    } catch (error) {
      showToast(i2("settings.importConfig.invalid"), 4000)
      return
    }
    if (!isObjectLike(data)) {
      showToast(i2("settings.importConfig.invalid"), 4000)
      return
    }
    const storageData = isObjectLike(data.storage) ? data.storage : null
    if (storageData) {
      const confirmed = confirm(i2("settings.importConfig.confirmAll"))
          if (!confirmed) return

          const currentKeys = await listAllStorageKeys()
          for (const key of currentKeys) {
            if (!Object.hasOwn(storageData, key)) {
          await deleteValue(key)
        }
          }
          for (const [key, value] of Object.entries(storageData)) {
            await setValue(key, sanitizeStorageValueForKey(key, value))
          }
          await reloadCachedValues()
          showToast(i2("settings.importConfig.done"), 3000)
          return
    }
    const settingsData = isObjectLike(data.settings)
      ? data.settings
      : looksLikeSettings(data)
      ? data
      : null
    const avatarData = isObjectLike(data.avatarData) ? data.avatarData : null

    if (!settingsData && !avatarData) {
      showToast(i2("settings.importConfig.invalid"), 4000)
      return
    }

    const isDifferentSite =
      typeof data.storageKey === "string" &&
      data.storageKey &&
      data.storageKey !== storageKey4
    const confirmed = isDifferentSite
      ? confirm(i2("settings.importConfig.diffSite", data.storageKey, storageKey4))
      : confirm(i2("settings.importConfig.confirm"))
    if (!confirmed) return

    if (settingsData) {
      await setValue2(storageKey, settingsData)
    }
    if (avatarData) {
      await setValue2(storageKey4, sanitizeSiteAvatarValues(avatarData))
    }
    await reloadCachedValues()
    showToast(i2("settings.importConfig.done"), 3000)
  }

  var getSettingsTable = () => ({
    ["enableCurrentSite_".concat(host2)]: {
      title: i2("settings.enableCurrentSite"),
      defaultValue: isEnabledByDefault(),
    },
    ...Object.fromEntries(
      allAvatarStyleList
        .filter((s) => s !== "gfriends" && s !== "ugly-avatar")
        .map((style) => [
          `style-${style}${suffix}`,
          {
            title: style
              .split("-")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" "),
            icon: `https://api.dicebear.com/6.x/${style}/svg?seed=UI`,
            defaultValue: style === "adventurer",
            group: 2,
          },
        ])
    ),
    ["style-ugly-avatar".concat(suffix)]: {
      title: "Ugly Avatar",
      icon: "https://cdn.jsdelivr.net/gh/utags/ugly-avatar-generated@main/svg/00/0010afd433ff844eb3da1d22515a96f8.svg",
      defaultValue: false,
      group: 2,
    },
    ["style-gfriends".concat(suffix)]: {
      title: "Japan Girl Friends (NSFW)",
      icon: "https://wsrv.nl/?url=cdn.jsdelivr.net/gh/gfriends/gfriends@master/Content/8-Honnaka/%E8%91%89%E6%9C%88%E3%81%BF%E3%82%8A%E3%81%82.jpg%3Ft%3D1644908887&w=96&h=96&dpr=2&fit=cover&a=focal&fpy=0.35&output=webp",
      defaultValue: false,
      group: 2,
    },
    ["autoReplaceAll".concat(suffix)]: {
      title: i2("settings.autoReplaceAll"),
      defaultValue: false,
      onConfirmChange(checked) {
        return !checked || confirm(i2("settings.autoReplaceAll.confirm"))
      },
      group: 3,
    },
    exportConfig: {
      title: i2("settings.exportConfig"),
      type: "action",
      async onclick() {
        await exportConfig()
      },
      group: 4,
    },
    importConfig: {
      title: i2("settings.importConfig"),
      type: "action",
      async onclick() {
        await importConfig()
      },
      group: 4,
    },
    clearData: {
      title: i2("settings.clearData"),
      type: "action",
      async onclick() {
        if (confirm(i2("settings.clearData.confirm"))) {
          await clearAvatarData()
          showToast(i2("settings.clearData.done"), 3000)
        }
      },
      group: 4,
    },
  })

  /**
   * ========== [ Keep track of selected style list ] ============
   */
  var avatarStyleList = []
  function updateAvatarStyleList() {
    avatarStyleList = allAvatarStyleList.filter((style) => getSettingsValue("style-"+style+suffix))
    if (avatarStyleList.length === 0 && !doc.hidden) {
      setTimeout(async () => {
        showToast(i2("alert.needsSelectOneAavatar"), 5000)
        await saveSettingsValues({ ["style-adventurer"+suffix]: true })
        const settingsContainer = $(".".concat(prefix, "container"))
        const settingsRoot =
          (settingsContainer == null ? void 0 : settingsContainer.shadowRoot) ||
          settingsContainer
        const firstStyleOption =
          settingsRoot == null
            ? void 0
            : settingsRoot.querySelector(
                '.'.concat(prefix, 'main [data-key="style-adventurer').concat(
                  suffix,
                  '"]'
                )
              )
        if (firstStyleOption) {
          firstStyleOption.scrollIntoView({ block: "nearest" })
        }
      }, 200)
    }
    if (getSettingsValue("style-ugly-avatar"+suffix)) setTimeout(initRamdomAvatar2)
    if (getSettingsValue("style-gfriends"+suffix)) setTimeout(initRamdomAvatar)
  }

  var lastValueOfEnableCurrentSite = true
  var lastValueOfAutoReplaceAll = false
  async function onSettingsChange() {
    const locale = getSettingsValue("locale") || getPrefferedLocale()
    resetI18n2(locale)
    if (getSettingsValue("enableCurrentSite_"+host2)) {
      if (!lastValueOfEnableCurrentSite) {
        if ($("#rua_tyle")) scanAvatars()
        else await main()
      }
    } else if (lastValueOfEnableCurrentSite) {
      for (const element of $$("img[data-rua-org-src]")) {
        if (element.dataset.ruaOrgSrc && element.src !== element.dataset.ruaOrgSrc) {
          element.src = element.dataset.ruaOrgSrc
        }
      }
    }
    lastValueOfEnableCurrentSite = getSettingsValue("enableCurrentSite_"+host2)
    if (getSettingsValue("autoReplaceAll"+suffix) && !lastValueOfAutoReplaceAll && !doc.hidden) {
      lastValueOfAutoReplaceAll = true
      scanAvatars()
    }
    lastValueOfAutoReplaceAll = getSettingsValue("autoReplaceAll"+suffix)
    updateAvatarStyleList()
  }

  /**
   * ========== [ Enhanced UI Interaction Logic with improved data URL support ] ============
   */
  function isRandomPickerVisible() {
    const picker = $(".rua_random_picker");
    return Boolean(picker && !picker.classList.contains("hide"));
  }

  function hideButtons(force = false) {
    if (!force && isRandomPickerVisible()) return;
    const container = $("#rua_container");
    if (container) $$(".change_button", container).forEach(btn => addClass(btn, "hide"));
  }

  function showButtons() {
    const container = $("#rua_container");
    if (container) $$(".change_button", container).forEach(btn => removeClass(btn, "hide"));
  }

  var currentTarget;
  var randomPickerRequestId = 0;
  var temporaryOriginalDatasetKey = "ruaTempOriginal";
  var temporaryAvatarSrcDatasetKey = "ruaTempAvatarSrc";
  var temporaryOriginalPreviewDuration = 3000;
  var temporaryOriginalRestoreTimerMap = new WeakMap();

  function resolveAvatarActionTarget(target) {
    if (!target) return null;
    if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(target)) {
      return target;
    }
    if (target.tagName === "IMG") {
      return target;
    }
    const image = $("img", target);
    return image || target;
  }

  function isTemporaryOriginalAvatar(element) {
    return Boolean(
      element &&
        element.dataset &&
        element.dataset[temporaryOriginalDatasetKey] === "1"
    );
  }

  function getTemporaryAvatarSrc(element) {
    return element && element.dataset
      ? element.dataset[temporaryAvatarSrcDatasetKey] || ""
      : "";
  }

  function setTemporaryAvatarSrc(element, src) {
    if (!element || !element.dataset) return;
    if (typeof src === "string" && src) {
      element.dataset[temporaryAvatarSrcDatasetKey] = src;
    } else {
      delete element.dataset[temporaryAvatarSrcDatasetKey];
    }
  }

  function setTemporaryOriginalAvatar(element, enabled) {
    if (!element || !element.dataset) return;
    if (enabled) {
      element.dataset[temporaryOriginalDatasetKey] = "1";
    } else {
      delete element.dataset[temporaryOriginalDatasetKey];
    }
  }

  function clearTemporaryOriginalRestoreTimer(element) {
    if (!element) return;
    const timerId = temporaryOriginalRestoreTimerMap.get(element);
    if (timerId === void 0) return;
    clearTimeout(timerId);
    temporaryOriginalRestoreTimerMap.delete(element);
  }

  function scheduleTemporaryOriginalRestore(
    element,
    callback,
    delay = temporaryOriginalPreviewDuration
  ) {
    if (!element || typeof callback !== "function") return;
    clearTemporaryOriginalRestoreTimer(element);
    const timerId = setTimeout(() => {
      temporaryOriginalRestoreTimerMap.delete(element);
      Promise.resolve(callback()).catch((error) => {
        console.error("Failed to restore avatar after preview:", error);
      });
    }, delay);
    temporaryOriginalRestoreTimerMap.set(element, timerId);
  }

  function clearTemporaryOriginalState(element) {
    if (!element) return;
    clearTemporaryOriginalRestoreTimer(element);
    if (!element.dataset) return;
    delete element.dataset[temporaryOriginalDatasetKey];
    delete element.dataset[temporaryAvatarSrcDatasetKey];
  }

  function getBackgroundImageUrl(value) {
    if (typeof value !== "string" || !value || value === "none") return "";
    if (!value.startsWith("url(") || !value.endsWith(")")) return "";
    let raw = value.slice(4, -1).trim();
    if (
      (raw.startsWith('"') && raw.endsWith('"')) ||
      (raw.startsWith("'") && raw.endsWith("'"))
    ) {
      raw = raw.slice(1, -1);
    }
    return raw;
  }

  function getHiddenAvatarPaintElement(element) {
    if (!element) return null;
    return element.querySelector(".inner") || element;
  }

  function getHiddenAvatarCurrentSrc(element) {
    const paintElement = getHiddenAvatarPaintElement(element);
    return paintElement ? getBackgroundImageUrl(paintElement.style.backgroundImage) : "";
  }

  function clearHiddenAvatarBackground(element) {
    const paintElement = getHiddenAvatarPaintElement(element);
    if (paintElement) paintElement.style.backgroundImage = "";
    removeClass(element, "rua-replaced");
  }

  function clearTemporaryOriginalByUserName(userName) {
    const normalizedUserName = normalizeUserName(userName);
    if (!normalizedUserName) return;
    for (const avatar of currentSite.getAvatarElements()) {
      const avatarUserName = normalizeUserName(
        avatar.dataset.ruaUserName || currentSite.getUserName(avatar)
      );
      if (avatarUserName === normalizedUserName) {
        clearTemporaryOriginalState(avatar);
      }
    }
  }

  function ensureRandomPicker(container) {
    if (!container) return null;
    return (
      $(".rua_random_picker", container) ||
      addElement2(container, "div", { class: "rua_random_picker hide" })
    );
  }

  function hideRandomPicker() {
    randomPickerRequestId++;
    const picker = $(".rua_random_picker");
    if (!picker) return;
    addClass(picker, "hide");
    picker.style.display = "none";
    picker.textContent = "";
  }

  function hideMenu(keepRandomPicker = false) {
    const menu = $(".rua_menu");
    if (menu) {
      addClass(menu, "hide");
      menu.style.display = "none";
      delete menu.dataset.anchorId;
    }
    if (!keepRandomPicker) {
      hideRandomPicker();
    }
  }

  var menuAnchorIdCounter = 0;
  function getMenuAnchorId(target) {
    if (!target) return "";
    if (!target.dataset.ruaMenuAnchorId) {
      menuAnchorIdCounter++;
      target.dataset.ruaMenuAnchorId = String(menuAnchorIdCounter);
    }
    return target.dataset.ruaMenuAnchorId;
  }

  function isMenuVisible(menu) {
    return Boolean(menu && !menu.classList.contains("hide"));
  }

  function toggleAdvancedMenu(menu, target) {
    if (!menu || !target) return;
    const anchorId = getMenuAnchorId(target);
    if (isMenuVisible(menu) && menu.dataset.anchorId === anchorId) {
      hideMenu();
      return;
    }
    openMenu(menu, target);
  }

  function isMenuRelated(target) {
    const menu = $(".rua_menu");
    const picker = $(".rua_random_picker");
    return Boolean(
      (menu && target && (target === menu || menu.contains(target))) ||
        (picker && target && (target === picker || picker.contains(target)))
    );
  }

  function positionFloatingPanel(panel, target) {
    if (!panel || !target) return;
    const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
    const pos = rect
      ? { top: rect.top + window.scrollY, left: rect.left + window.scrollX }
      : getOffsetPosition(target);
    const scrollTop = window.scrollY || doc.documentElement.scrollTop || 0;
    const scrollLeft = window.scrollX || doc.documentElement.scrollLeft || 0;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    panel.style.visibility = "hidden";
    panel.style.display = "grid";
    const panelWidth = panel.offsetWidth;
    const panelHeight = panel.offsetHeight;

    let top = pos.top + target.clientHeight + 8;
    let left = pos.left;
    if (left + panelWidth > scrollLeft + viewportWidth) {
      left = scrollLeft + viewportWidth - panelWidth - 8;
    }
    if (left < scrollLeft) {
      left = scrollLeft + 4;
    }
    if (top + panelHeight > scrollTop + viewportHeight) {
      top = pos.top - panelHeight - 8;
    }
    if (top < scrollTop) {
      top = scrollTop + 4;
    }
    panel.style.top = `${top}px`;
    panel.style.left = `${left}px`;
    panel.style.visibility = "visible";
  }

  function getTargetUserName(target) {
    if (!target) return "";
    const avatarTarget = resolveAvatarActionTarget(target) || target;
    const cachedUserName = normalizeUserName(
      (avatarTarget.dataset && avatarTarget.dataset.ruaUserName) ||
        (target.dataset && target.dataset.ruaUserName)
    );
    if (host.includes("discord")) {
      if (isDiscordStrictUserName(cachedUserName)) return cachedUserName;
      const userName = normalizeUserName(currentSite.getUserName(avatarTarget));
      return isDiscordStrictUserName(userName) ? userName : "";
    }
    const userName = normalizeUserName(
      cachedUserName ||
        currentSite.getUserName(avatarTarget)
    );
    if (host.includes("telegram")) {
      return isTelegramStrictUserName(userName) ? userName : "";
    }
    return userName || buildDeterministicFallbackUserName("rua_user", avatarTarget);
  }

  function getAvatarIdentityUnavailableMessage() {
    if (host.includes("discord")) {
      return "Discord user ID is not available for this avatar.";
    }
    if (host.includes("telegram")) {
      return "Telegram peer id is not ready for this avatar.";
    }
    return "Avatar identity is not ready for this avatar.";
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () =>
        reject(reader.error || new Error("Failed to read image data"));
      reader.readAsDataURL(blob);
    });
  }

  async function readClipboardImageAsDataUrl() {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      return null;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imageType = (item.types || []).find((type) =>
          type.startsWith("image/")
        );
        if (imageType) {
          const blob = await item.getType(imageType);
          const dataUrl = await blobToDataUrl(blob);
          return dataUrl || null;
        }
      }
    } catch (error) {
      console.warn("Clipboard read failed:", error);
    }
    return null;
  }

  async function waitForPasteImage(timeoutMs = 10000) {
    return new Promise((resolve) => {
      const pasteCatcher = doc.createElement("div");
      pasteCatcher.contentEditable = "true";
      pasteCatcher.setAttribute("aria-hidden", "true");
      pasteCatcher.style.cssText =
        "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";

      const parent = doc.body || doc.documentElement;
      if (!parent) {
        resolve(null);
        return;
      }
      parent.appendChild(pasteCatcher);

      const activeElement = doc.activeElement;
      pasteCatcher.focus();

      let settled = false;
      const cleanup = () => {
        if (settled) return;
        settled = true;
        pasteCatcher.removeEventListener("paste", onPaste, true);
        pasteCatcher.remove();
        if (activeElement && typeof activeElement.focus === "function") {
          try {
            activeElement.focus();
          } catch (error) {
            console.warn("Failed to restore focus:", error);
          }
        }
      };

      const timer = setTimeout(() => {
        cleanup();
        resolve(null);
      }, timeoutMs);

      const onPaste = async (event) => {
        event.preventDefault();
        const items =
          event.clipboardData && event.clipboardData.items
            ? Array.from(event.clipboardData.items)
            : [];
        for (const item of items) {
          if (item.kind === "file" && item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) {
              try {
                const dataUrl = await blobToDataUrl(file);
                clearTimeout(timer);
                cleanup();
                resolve(dataUrl || null);
                return;
              } catch (error) {
                console.error("Failed to read pasted image:", error);
              }
            }
          }
        }
        clearTimeout(timer);
        cleanup();
        resolve(null);
      };

      pasteCatcher.addEventListener("paste", onPaste, true);
    });
  }

  async function getClipboardImageDataUrl() {
    const dataUrl = await readClipboardImageAsDataUrl();
    if (dataUrl) return dataUrl;
    showToast("Paste image now (Ctrl/Cmd+V)...", 4000);
    return await waitForPasteImage(10000);
  }

  async function applyAvatarSource(target, src) {
    const avatarTarget = resolveAvatarActionTarget(target);
    if (!avatarTarget || !src) return false;
    const userName = getTargetUserName(avatarTarget);
    if (!userName) return false;
    const saved = await saveAvatar(userName, src);
    if (!saved) {
      showToast("Avatar is already assigned to another user.", 4000);
      return false;
    }
    clearTemporaryOriginalState(avatarTarget);
    if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)) {
      await changeHiddenAvatarWithDataUrlSupport(avatarTarget, src, true);
    } else {
      await changeAvatarWithDataUrlSupport(avatarTarget, src, true);
    }
    return true;
  }

  async function buildRandomAvatarCandidates(target, count = 10) {
    const userName = getTargetUserName(target);
    if (!userName) return [];
    const reservedSources = getCurrentSiteAvatarSources(cachedValues);
    const options = [];
    const seen = new Set();
    let attempts = 0;
    const maxAttempts = count * 6;
    while (options.length < count && attempts < maxAttempts) {
      attempts++;
      const dataUrl = await getUniqueRandomAvatarForUser(
        userName,
        avatarStyleList,
        12,
        reservedSources
      );
      if (!dataUrl || seen.has(dataUrl)) continue;
      seen.add(dataUrl);
      options.push(dataUrl);
    }
    return options;
  }

  async function openRandomAvatarPicker(container, target) {
    if (!container || !target) return;
    if (!avatarStyleList || avatarStyleList.length === 0) {
      showToast(i2("alert.needsSelectOneAavatar"), 4000);
      return;
    }
    showButtons();
    const picker = ensureRandomPicker(container);
    if (!picker) return;
    const requestId = ++randomPickerRequestId;
    picker.innerHTML = "";
    addElement2(picker, "div", {
      class: "rua_random_picker_loading",
      textContent: i2("menu.randomAvatarPickerLoading"),
    });
    removeClass(picker, "hide");
    picker.style.display = "grid";
    positionFloatingPanel(picker, target);

    const options = await buildRandomAvatarCandidates(target, 10);
    if (requestId !== randomPickerRequestId) return;

    picker.innerHTML = "";
    if (options.length === 0) {
      addElement2(picker, "div", {
        class: "rua_random_picker_empty",
        textContent: i2("menu.randomAvatarPickerEmpty"),
      });
      positionFloatingPanel(picker, target);
      return;
    }
    for (const src of options) {
      const item = addElement2(picker, "button", {
        class: "rua_random_picker_item",
        type: "button",
        title: i2("menu.randomAvatar"),
      });
      addElement2(item, "img", {
        src,
        alt: "random-avatar",
        loading: "lazy",
        decoding: "async",
        referrerpolicy: "no-referrer",
      });
      addEventListener(item, "click", async () => {
        const applied = await applyAvatarSource(target, src);
        if (applied) {
          hideMenu();
        }
      });
    }
    positionFloatingPanel(picker, target);
  }

  async function applyRandomAvatar(target) {
    if (!target) return;
    hideRandomPicker();
    const userName = getTargetUserName(target);
    if (!userName) {
      showToast(getAvatarIdentityUnavailableMessage(), 4000);
      return;
    }
    const dataUrl = await getUniqueRandomAvatarForUser(userName, avatarStyleList);
    if (!dataUrl) {
      showToast("Failed to get a unique random avatar.", 5000);
      return;
    }
    await applyAvatarSource(target, dataUrl);
  }

  async function applyCustomAvatar(target) {
    const avatarTarget = resolveAvatarActionTarget(target);
    if (!avatarTarget) return;
    const userName = getTargetUserName(avatarTarget);
    if (!userName) {
      showToast(getAvatarIdentityUnavailableMessage(), 4000);
      return;
    }
    const url = prompt(i2("prompt.enterAvatarLink"), "");
    if (!url) return;
    showToast("Loading custom avatar...", 2000);
    let hasSaved = false;
    try {
      let storedUrl = url;
      if (url.startsWith("data:")) {
        const isValid = await validateImageUrl(url);
        if (!isValid) {
          showToast("Invalid data URL format", 3000);
          return;
        }
        storedUrl = url;
      } else {
        const dataUrl = await gmXhrGetImageAsDataURL(url);
        storedUrl = dataUrl;
      }

      if (!isAvatarAssignableToUser(userName, storedUrl)) {
        showToast("Avatar is already assigned to another user.", 4000);
        return;
      }
      const saved = await saveAvatar(userName, storedUrl);
      if (!saved) {
        showToast("Avatar is already assigned to another user.", 4000);
        return;
      }
      hasSaved = true;
      clearTemporaryOriginalState(avatarTarget);

      if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)) {
        await changeHiddenAvatarWithDataUrlSupport(avatarTarget, storedUrl, true);
      } else {
        await changeAvatarWithDataUrlSupport(avatarTarget, storedUrl, true);
      }
      showToast("Custom avatar applied!", 3000);
    } catch (error) {
      console.error("Error loading custom avatar:", error);
      showToast("Failed to load custom avatar.", 5000);
      if (hasSaved) {
        await removeAvatar(userName);
      }
      if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)) {
        clearHiddenAvatarBackground(avatarTarget);
      } else if (avatarTarget.dataset.ruaOrgSrc) {
        avatarTarget.src = avatarTarget.dataset.ruaOrgSrc;
      }
    }
  }

  async function applyPastedAvatar(target) {
    const avatarTarget = resolveAvatarActionTarget(target);
    if (!avatarTarget) return;
    const userName = getTargetUserName(avatarTarget);
    if (!userName) {
      showToast(getAvatarIdentityUnavailableMessage(), 4000);
      return;
    }
    let hasSaved = false;
    try {
      const dataUrl = await getClipboardImageDataUrl();
      if (!dataUrl) {
        showToast("No image found in clipboard.", 4000);
        return;
      }
      const isValid = await validateImageUrl(dataUrl);
      if (!isValid) {
        showToast("Clipboard image is invalid.", 4000);
        return;
      }

      if (!isAvatarAssignableToUser(userName, dataUrl)) {
        showToast("Avatar is already assigned to another user.", 4000);
        return;
      }
      const saved = await saveAvatar(userName, dataUrl);
      if (!saved) {
        showToast("Avatar is already assigned to another user.", 4000);
        return;
      }
      hasSaved = true;
      clearTemporaryOriginalState(avatarTarget);

      if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)) {
        await changeHiddenAvatarWithDataUrlSupport(avatarTarget, dataUrl, true);
      } else {
        await changeAvatarWithDataUrlSupport(avatarTarget, dataUrl, true);
      }
      showToast("Pasted image applied!", 3000);
    } catch (error) {
      console.error("Error applying pasted image:", error);
      showToast("Failed to paste image.", 5000);
      if (hasSaved) {
        await removeAvatar(userName);
      }
    }
  }

  async function toggleOriginalAvatar(target) {
    const avatarTarget = resolveAvatarActionTarget(target);
    if (!avatarTarget) return;
    const userName = getTargetUserName(avatarTarget);
    const changedAvatar = getChangedAavatar(userName);
    if (!changedAvatar) return;

    const restorePreview = async () => {
      if (!isTemporaryOriginalAvatar(avatarTarget)) return;
      const restoreSrc =
        getTemporaryAvatarSrc(avatarTarget) ||
        getChangedAavatar(userName) ||
        changedAvatar;
      if (!restoreSrc) {
        clearTemporaryOriginalState(avatarTarget);
        return;
      }
      clearTemporaryOriginalState(avatarTarget);
      if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)) {
        await changeHiddenAvatarWithDataUrlSupport(avatarTarget, restoreSrc, true);
      } else {
        await changeAvatarWithDataUrlSupport(avatarTarget, restoreSrc, true);
      }
    };

    if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)) {
      const paintElement = getHiddenAvatarPaintElement(avatarTarget);
      if (!paintElement) return;
      const restoreSrc =
        getTemporaryAvatarSrc(avatarTarget) ||
        getBackgroundImageUrl(paintElement.style.backgroundImage) ||
        changedAvatar;
      if (!restoreSrc) return;
      setTemporaryAvatarSrc(avatarTarget, restoreSrc);
      setTemporaryOriginalAvatar(avatarTarget, true);
      clearHiddenAvatarBackground(avatarTarget);
      scheduleTemporaryOriginalRestore(avatarTarget, restorePreview);
      return;
    }

    if (!avatarTarget.dataset.ruaOrgSrc) return;
    const restoreSrc =
      getTemporaryAvatarSrc(avatarTarget) || avatarTarget.src || changedAvatar;
    if (!restoreSrc) return;
    setTemporaryAvatarSrc(avatarTarget, restoreSrc);
    setTemporaryOriginalAvatar(avatarTarget, true);
    if (avatarTarget.src !== avatarTarget.dataset.ruaOrgSrc) {
      avatarTarget.src = avatarTarget.dataset.ruaOrgSrc;
    }
    scheduleTemporaryOriginalRestore(avatarTarget, restorePreview);
  }

  async function restoreAndClearAvatar(target) {
    const avatarTarget = resolveAvatarActionTarget(target);
    if (!avatarTarget) return;
    const userName = getTargetUserName(avatarTarget);
    clearTemporaryOriginalState(avatarTarget);
    if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)) {
      clearHiddenAvatarBackground(avatarTarget);
    } else if (avatarTarget.dataset.ruaOrgSrc) {
      await changeAvatarWithDataUrlSupport(
        avatarTarget,
        avatarTarget.dataset.ruaOrgSrc,
        true
      );
    }
    await removeAvatar(userName);
  }

  function updateMenuItemsVisibility(target) {
    const menu = $(".rua_menu");
    const avatar = target || currentTarget;
    if (!menu || !avatar) return;
    const avatarTarget = resolveAvatarActionTarget(avatar) || avatar;
    const userName = getTargetUserName(avatarTarget);
    const hasChanged = Boolean(getChangedAavatar(userName));
    const isHidden = Boolean(
      currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatarTarget)
    );
    const canRestore =
      hasChanged &&
      (isHidden || Boolean(avatarTarget.dataset && avatarTarget.dataset.ruaOrgSrc));
    const toggleItem = $(".rua_menu_toggle", menu);
    const restoreItem = $(".rua_menu_restore", menu);
    if (toggleItem) toggleItem.style.display = canRestore ? "" : "none";
    if (restoreItem) restoreItem.style.display = canRestore ? "" : "none";
  }

  function ensureMenu(container) {
    const menu = $(".rua_menu", container) || addElement2(container, "div", { class: "rua_menu hide" });
    if (!menu.dataset.initialized) {
      menu.dataset.initialized = "1";
      addElement2(menu, "button", {
        class: "rua_menu_item rua_menu_random",
        textContent: i2("menu.randomAvatar"),
        async onclick() {
          hideMenu(true);
          await openRandomAvatarPicker(container, currentTarget);
        },
      });
      addElement2(menu, "button", {
        class: "rua_menu_item rua_menu_advanced",
        textContent: i2("menu.customAvatarUrl"),
        async onclick() {
          await applyCustomAvatar(currentTarget);
          hideMenu();
        },
      });
      addElement2(menu, "button", {
        class: "rua_menu_item rua_menu_paste",
        textContent: i2("menu.pasteImage"),
        async onclick() {
          await applyPastedAvatar(currentTarget);
          hideMenu();
        },
      });
      addElement2(menu, "button", {
        class: "rua_menu_item rua_menu_toggle",
        textContent: i2("menu.toggleOriginalAvatar"),
        async onclick() {
          await toggleOriginalAvatar(currentTarget);
          hideMenu();
        },
      });
      addElement2(menu, "button", {
        class: "rua_menu_item rua_menu_restore",
        textContent: i2("menu.restoreAndClear"),
        async onclick() {
          await restoreAndClearAvatar(currentTarget);
          hideMenu();
        },
      });
      addElement2(menu, "button", {
        class: "rua_menu_item rua_menu_close",
        textContent: i2("menu.close"),
        onclick() {
          hideMenu();
        },
      });
    }
    return menu;
  }

  function openMenu(menu, target) {
    if (!menu || !target) return;
    hideRandomPicker();
    updateMenuItemsVisibility(target);
    removeClass(menu, "hide");
    menu.style.display = "block";
    const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
    const pos = rect
      ? { top: rect.top + window.scrollY, left: rect.left + window.scrollX }
      : getOffsetPosition(target);
    const scrollTop = window.scrollY || doc.documentElement.scrollTop || 0;
    const scrollLeft = window.scrollX || doc.documentElement.scrollLeft || 0;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    menu.style.visibility = "hidden";
    menu.style.display = "block";
    const menuWidth = menu.offsetWidth;
    const menuHeight = menu.offsetHeight;
    let top = pos.top;
    let left = pos.left + target.clientWidth;
    if (left + menuWidth > scrollLeft + viewportWidth) {
      left = pos.left - menuWidth;
    }
    if (left < scrollLeft) {
      left = scrollLeft;
    }
    if (top + menuHeight > scrollTop + viewportHeight) {
      top = scrollTop + viewportHeight - menuHeight;
    }
    if (top < scrollTop) {
      top = scrollTop;
    }
    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;
    menu.style.visibility = "visible";
    menu.dataset.anchorId = getMenuAnchorId(target);
  }

  function applyTelegramButtonStyle(button, isAdvanced) {
    if (!button) return;
    const styles2 = [
      ["position", "absolute"],
      ["box-sizing", "border-box"],
      ["width", "20px"],
      ["height", "20px"],
      ["padding", isAdvanced ? "0" : "1px"],
      ["border", "1px solid #555"],
      ["background", "#f4f4f4cc"],
      ["color", "#0d6efd"],
      ["cursor", "pointer"],
      ["border-radius", "3px"],
      ["line-height", "18px"],
      ["font-size", "14px"],
      ["text-align", "center"],
      ["outline", "none"],
      ["box-shadow", "none"],
      ["appearance", "none"],
      ["-webkit-appearance", "none"],
      ["-webkit-tap-highlight-color", "transparent"],
      ["z-index", "10001"],
    ];
    for (const [prop, value] of styles2) {
      button.style.setProperty(prop, value, "important");
    }
  }

  function addChangeButton(element) {
      currentTarget = element;
      const isDiscord = host2.includes("discord");
      const isTelegram = host2.includes("telegram");
      if (isTelegram && isTelegramSymbolMenuElement(element)) return;

      // Discord-specific logic
      if (isDiscord) {
          if (!getTargetUserName(element)) return;
          const container = $("#rua_container") || addElement2(doc.body, "div", { id: "rua_container", class: "discord-style" });
          const quickBtn = $(".change_button.quick", container) || addElement2(container, "button", { innerHTML: changeIcon, class: "change_button quick" });
          const advBtn = $(".change_button.advanced", container) || addElement2(container, "button", { textContent: "...", class: "change_button advanced" });
          advBtn.textContent = "...";
          const menu = ensureMenu(container);

          quickBtn.onclick = async () => {
              addClass(quickBtn, "active"); setTimeout(() => removeClass(quickBtn, "active"), 200);
              hideMenu(true);
              await openRandomAvatarPicker(container, currentTarget);
          };
          advBtn.onclick = async () => {
              addClass(advBtn, "active"); setTimeout(() => removeClass(advBtn, "active"), 200);
              toggleAdvancedMenu(menu, currentTarget);
          };

          const isDark = window.getComputedStyle(document.body).backgroundColor.match(/\d+/g)?.slice(0, 3).reduce((a, c) => a + parseInt(c, 10), 0) < 382;
          [quickBtn, advBtn].forEach(btn => { isDark ? addClass(btn, "dark") : removeClass(btn, "dark"); removeClass(btn, "hide"); });

          const rect = element.getBoundingClientRect();
          const leftOffset = rect.width - quickBtn.clientWidth;
          quickBtn.style.top = `${rect.top + window.scrollY}px`;
          quickBtn.style.left = `${rect.left + window.scrollX + leftOffset}px`;
          advBtn.style.top = `${rect.top + window.scrollY + quickBtn.clientHeight}px`;
          advBtn.style.left = `${rect.left + window.scrollX + leftOffset}px`;

          const onOut = (ev) => {
              if (isRandomPickerVisible()) return;
              if (isMenuRelated(ev.relatedTarget)) return;
              if (!ev.relatedTarget || (ev.relatedTarget !== quickBtn && ev.relatedTarget !== advBtn)) {
                  hideButtons();
                  removeEventListener(element, "mouseout", onOut);
              }
          };
          const btnOutHandler = (ev) => {
              if (isRandomPickerVisible()) return;
              if (isMenuRelated(ev.relatedTarget)) return;
              if (!ev.relatedTarget || (ev.relatedTarget !== quickBtn && ev.relatedTarget !== advBtn && ev.relatedTarget !== element)) {
                  hideButtons();
              }
          };
          addEventListener(element, "mouseout", onOut);
          addEventListener(quickBtn, "mouseout", btnOutHandler);
          addEventListener(advBtn, "mouseout", btnOutHandler);
      }
      // Telegram-specific logic
      else if (isTelegram) {
          const container = $("#rua_container") || addElement2(doc.body, "div", { id: "rua_container", class: "telegram-style" });
          const quickBtn = $(".change_button.quick", container) || addElement2(container, "button", { innerHTML: changeIcon, class: "change_button quick" });
          const advBtn = $(".change_button.advanced", container) || addElement2(container, "button", { textContent: "...", class: "change_button advanced" });
          advBtn.textContent = "...";
          const menu = ensureMenu(container);

          quickBtn.onclick = async () => {
              addClass(quickBtn, "active"); setTimeout(() => removeClass(quickBtn, "active"), 200);
              hideMenu(true);
              await openRandomAvatarPicker(container, currentTarget);
          };
          advBtn.onclick = async () => {
              addClass(advBtn, "active"); setTimeout(() => removeClass(advBtn, "active"), 200);
              toggleAdvancedMenu(menu, currentTarget);
          };

          const isDark = document.documentElement.classList.contains('theme-dark') || document.body.classList.contains('theme-dark') || window.getComputedStyle(document.body).backgroundColor.match(/\d+/g)?.slice(0, 3).reduce((a, c) => a + parseInt(c, 10), 0) < 382;
          applyTelegramButtonStyle(quickBtn, false);
          applyTelegramButtonStyle(advBtn, true);
          [quickBtn, advBtn].forEach(btn => { isDark ? addClass(btn, "dark") : removeClass(btn, "dark"); removeClass(btn, "hide"); });

          const rect = element.getBoundingClientRect();
          const leftOffset = rect.width - quickBtn.clientWidth;
          quickBtn.style.top = `${rect.top + window.scrollY}px`;
          quickBtn.style.left = `${rect.left + window.scrollX + leftOffset}px`;
          advBtn.style.top = `${rect.top + window.scrollY + quickBtn.clientHeight}px`;
          advBtn.style.left = `${rect.left + window.scrollX + leftOffset}px`;

          const onOut = (ev) => {
              if (isRandomPickerVisible()) return;
              if (isMenuRelated(ev.relatedTarget)) return;
              if (!ev.relatedTarget || (ev.relatedTarget !== quickBtn && ev.relatedTarget !== advBtn)) {
                  hideButtons();
                  removeEventListener(element, "mouseout", onOut);
              }
          };
          const btnOutHandler = (ev) => {
              if (isRandomPickerVisible()) return;
              if (isMenuRelated(ev.relatedTarget)) return;
              if (!ev.relatedTarget || (ev.relatedTarget !== quickBtn && ev.relatedTarget !== advBtn && ev.relatedTarget !== element)) {
                  hideButtons();
              }
          };
          addEventListener(element, "mouseout", onOut);
          addEventListener(quickBtn, "mouseout", btnOutHandler);
          addEventListener(advBtn, "mouseout", btnOutHandler);
      }
      // Generic logic for all other sites (e.g., linux.do, v2ex)
      else {
          const container = $("#rua_container") || addElement2(doc.body, "div", { id: "rua_container" });
          const changeButton = $(".change_button.quick", container) || addElement2(container, "button", { innerHTML: changeIcon, class: "change_button quick" });
          const changeButton2 = $(".change_button.advanced", container) || addElement2(container, "button", { textContent: "...", class: "change_button advanced" });
          changeButton2.textContent = "...";
          const menu = ensureMenu(container);

          changeButton.onclick = async () => {
              addClass(changeButton, "active"); setTimeout(() => removeClass(changeButton, "active"), 200);
              hideMenu(true);
              await openRandomAvatarPicker(container, currentTarget);
          };
          changeButton2.onclick = async () => {
              addClass(changeButton2, "active"); setTimeout(() => removeClass(changeButton2, "active"), 200);
              toggleAdvancedMenu(menu, currentTarget);
          };

          removeClass(changeButton, "hide");
          removeClass(changeButton2, "hide");
          const pos = getOffsetPosition(element);
          const leftOffset = element.clientWidth - changeButton.clientWidth > 20 ? element.clientWidth - changeButton.clientWidth : element.clientWidth - 1;
          changeButton.style.top = `${pos.top}px`;
          changeButton.style.left = `${pos.left + leftOffset}px`;
          changeButton2.style.top = `${pos.top + changeButton.clientHeight}px`;
          changeButton2.style.left = `${pos.left + leftOffset}px`;

          const mouseoutHandler = (ev) => {
              if (isRandomPickerVisible()) return;
              if (isMenuRelated(ev.relatedTarget)) return;
              addClass(changeButton, "hide");
              addClass(changeButton2, "hide");
              removeEventListener(element, "mouseout", mouseoutHandler);
          };
          addEventListener(element, "mouseout", mouseoutHandler);
      }
  }

  /**
   * [ENHANCED] changeHiddenAvatar with improved data URL support
   */
  async function changeHiddenAvatarWithDataUrlSupport(element, src, animation = false) {
    if (element.ruaLoading) return;
    if (!element.isConnected) return;
    const paintElement = getHiddenAvatarPaintElement(element);
    if (!paintElement) return;
    clearTemporaryOriginalState(element);

    element.ruaLoading = true;
    if (animation) addClass(element, "rua_fadeout");

    try {
        let processedSrc = src;

        // Enhanced data URL handling for background images
        if (src.startsWith('data:')) {
            const isValid = await validateImageUrl(src);
            if (!isValid) {
                console.warn('Invalid data URL for hidden avatar:', src.substring(0, 100));
                showToast('Invalid image data', 3000);
                return;
            }
            // For Telegram hidden avatars, data URLs work well in backgroundImage
            processedSrc = src;
        }

        paintElement.style.backgroundImage = `url("${processedSrc}")`;
        requestAnimationFrame(() => {
            addClass(element, "rua-replaced");
            const peerColorClass = currentSite.getPeerColorClass && currentSite.getPeerColorClass(element);
            if (peerColorClass) element.dataset.ruaPeerColorClass = peerColorClass;
            setTimeout(() => {
                element.ruaLoading = false;
                removeClass(element, "rua_fadeout");
            }, animation ? 300 : 50);
        });
    } catch (error) {
        console.error('Error setting hidden avatar:', error);
        element.ruaLoading = false;
        removeClass(element, "rua_fadeout");
        showToast('Failed to set avatar', 3000);
    }
  }

  /**
   * [ENHANCED] changeAvatar with improved data URL support
   */
  async function changeAvatarWithDataUrlSupport(element, src, animation = false) {
    if (element.ruaLoading) return;
    if (!element.isConnected) return;
    clearTemporaryOriginalState(element);
    if (!element.dataset.ruaOrgSrc) {
        element.dataset.ruaOrgSrc = element.dataset.src || element.src || element.getAttribute('src');
    }

    element.ruaLoading = true;

    try {
        let processedSrc = src;

        // Enhanced data URL handling
        if (src.startsWith('data:')) {
            const isValid = await validateImageUrl(src);
            if (!isValid) {
                console.warn('Invalid data URL for avatar:', src.substring(0, 100));
                showToast('Invalid image data', 3000);
                return;
            }

            // For some sites, converting to blob URL might provide better compatibility
            if (host2.includes("discord") || host2.includes("v2ex")) {
                try {
                    processedSrc = await dataUrlToBlobUrl(src);
                } catch (err) {
                    console.warn("Failed to convert data URL to blob URL, using original:", err);
                    processedSrc = src;
                }
            } else {
                processedSrc = src; // Use data URL directly
            }
        }

        const handler = () => {
            if (element.src === processedSrc) {
                requestAnimationFrame(() => {
                    element.ruaLoading = false;
                    removeClass(element, "rua_fadeout");
                });
            }
            removeEventListener(element, "load", handler);
            removeEventListener(element, "error", handler);
        };

        const errorHandler = () => {
            console.error('Error loading avatar:', processedSrc);
            element.ruaLoading = false;
            removeClass(element, "rua_fadeout");
            showToast('Failed to load avatar', 3000);

            // Fallback to original
            if (element.dataset.ruaOrgSrc) {
                element.src = element.dataset.ruaOrgSrc;
            }
            removeEventListener(element, "load", handler);
            removeEventListener(element, "error", errorHandler);
        };

        if (animation) addClass(element, "rua_fadeout");
        addEventListener(element, "load", handler);
        addEventListener(element, "error", errorHandler);
        element.src = processedSrc;

    } catch (error) {
        console.error('Error setting avatar:', error);
        element.ruaLoading = false;
        removeClass(element, "rua_fadeout");
        showToast('Failed to set avatar', 3000);
    }
  }

  // Legacy functions for backward compatibility
  function changeHiddenAvatar(element, src, animation = false) {
    return changeHiddenAvatarWithDataUrlSupport(element, src, animation);
  }

  function changeAvatar(element, src, animation = false) {
    return changeAvatarWithDataUrlSupport(element, src, animation);
  }

  /**
   * [FIXED] Enhanced scanAvatars with:
   * - Async scan lock to prevent concurrent overlapping scans (root cause of reaction flicker)
   * - DOM-detached element check before applying changes
   * - Proper cleanup of stale identity state when reaction users change
   * - Strict Telegram peer-id identity
   */
  var scanAvatarsLocked = false;
  var scanAvatarsPending = false;

  var scanAvatarsCore = async () => {
    if (doc.hidden || !getSettingsValue("enableCurrentSite_"+host2)) return;

    // Async lock: if a scan is already running, mark pending and return.
    // The running scan will re-trigger when it finishes.
    if (scanAvatarsLocked) {
      scanAvatarsPending = true;
      return;
    }
    scanAvatarsLocked = true;
    scanAvatarsPending = false;

    try {
      const newValues = {};
      const reservedSources = getCurrentSiteAvatarSources(cachedValues);
      const isDiscordHost = host.includes("discord");
      const isTelegramHost = host.includes("telegram");
	      const avatars = currentSite
	        .getAvatarElements()
	        .filter(
	          (avatar) =>
	            !avatar.closest('#avatar-manager-modal') &&
	            !avatar.closest('#rua-avatar-manager-host') &&
	            !(isTelegramHost && isTelegramSymbolMenuElement(avatar))
	        );

      for (const avatar of avatars) {
          if (avatar.dataset.ruaStatus === 'processed') continue;

          // Skip elements that are no longer attached to the DOM (removed during transition)
          if (!avatar.isConnected) continue;

          const identityKey = isTelegramHost
            ? getTelegramAvatarIdentityKey(avatar)
            : "";
          const previousIdentityKey = avatar.dataset.ruaIdentityKey || "";
          const identityChanged =
            isTelegramHost &&
            previousIdentityKey &&
            previousIdentityKey !== identityKey;
          let userName = normalizeUserName(avatar.dataset.ruaUserName);
          if (isDiscordHost && !isDiscordStrictUserName(userName)) {
              userName = "";
          }
          if (isTelegramHost && !isTelegramStrictUserName(userName)) {
              userName = "";
          }
          const shouldRefreshUserName =
            !userName ||
            identityChanged ||
            (isTelegramHost && (!identityKey || identityKey !== previousIdentityKey));

          if (shouldRefreshUserName) {
              // When identity changed (e.g. reaction user swap), clean up old state
              // to prevent avatar "leaks" between users
              if (identityChanged) {
                  clearTemporaryOriginalState(avatar);
                  if (
                    !(currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatar)) &&
                    avatar.dataset.ruaOrgSrc &&
                    avatar.src !== avatar.dataset.ruaOrgSrc
                  ) {
                      avatar.src = avatar.dataset.ruaOrgSrc;
                  }
                  delete avatar.dataset.ruaOrgSrc;
                  delete avatar.dataset.ruaStatus;
                  // For hidden avatars (no-photo), also clear the background replacement
                  if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatar)) {
                      clearHiddenAvatarBackground(avatar);
                  }
              }

              userName = normalizeUserName(currentSite.getUserName(avatar));

              if (isDiscordHost && !isDiscordStrictUserName(userName)) {
                  clearTemporaryOriginalState(avatar);
                  if (avatar.dataset.ruaOrgSrc && avatar.src !== avatar.dataset.ruaOrgSrc) {
                      avatar.src = avatar.dataset.ruaOrgSrc;
                  }
                  delete avatar.dataset.ruaOrgSrc;
                  delete avatar.dataset.ruaStatus;
                  delete avatar.dataset.ruaUserName;
                  continue;
              }

              if (isTelegramHost && !isTelegramStrictUserName(userName)) {
                  clearTemporaryOriginalState(avatar);
                  if (currentSite.isHiddenAvatar && currentSite.isHiddenAvatar(avatar)) {
                      clearHiddenAvatarBackground(avatar);
                  } else if (
                    avatar.dataset.ruaOrgSrc &&
                    avatar.src !== avatar.dataset.ruaOrgSrc
                  ) {
                      avatar.src = avatar.dataset.ruaOrgSrc;
                  }
                  delete avatar.dataset.ruaOrgSrc;
                  delete avatar.dataset.ruaStatus;
                  delete avatar.dataset.ruaUserName;
                  delete avatar.dataset.ruaIdentityKey;
                  continue;
              }

              if (!userName) continue;
              avatar.dataset.ruaUserName = userName;
              setAttributes(avatar, {
                  loading: "lazy",
                  decoding: "async",
                  referrerpolicy: "no-referrer",
                  rel: "noreferrer",
              });
          } else if (avatar.dataset.ruaUserName !== userName) {
              avatar.dataset.ruaUserName = userName;
          }
          if (isTelegramHost && identityKey && avatar.dataset.ruaIdentityKey !== identityKey) {
              avatar.dataset.ruaIdentityKey = identityKey;
          }

          const newAvatarSrc = getChangedAavatar(userName);
          const temporaryOriginal = isTemporaryOriginalAvatar(avatar);

          if (newAvatarSrc) {
              if (temporaryOriginal) {
                  continue;
              }
              // Re-check DOM attachment before applying (element may have been removed during prior awaits)
              if (!avatar.isConnected) continue;

              // Case 1: Avatar has a replacement in storage.
              if (host.includes("telegram") && currentSite.isHiddenAvatar(avatar)) {
                  const currentHiddenSrc = getHiddenAvatarCurrentSrc(avatar);
                  if (currentHiddenSrc !== newAvatarSrc) {
                      await changeHiddenAvatarWithDataUrlSupport(avatar, newAvatarSrc, false);
                  }
              } else if (avatar.src !== newAvatarSrc) {
                  await changeAvatarWithDataUrlSupport(avatar, newAvatarSrc, false);
              }
          } else {
              if (temporaryOriginal) {
                  clearTemporaryOriginalState(avatar);
              }
              // Case 2: Avatar has NO replacement in storage.
              if (
                host.includes("telegram") &&
                currentSite.isHiddenAvatar(avatar) &&
                avatar.classList.contains('rua-replaced')
              ) {
                  if (!avatar.isConnected) continue;
                  clearHiddenAvatarBackground(avatar);
              } else if (avatar.dataset.ruaOrgSrc) {
                  if (!avatar.isConnected) continue;
                  // Subcase 2a: We've modified this avatar before (it has an original src stored).
                  // This means the user has been restored (e.g., via manager). Revert it.
                  if (avatar.src !== avatar.dataset.ruaOrgSrc) {
                      avatar.src = avatar.dataset.ruaOrgSrc;
                  }
                  // Clean up to prevent re-processing
                  avatar.removeAttribute('data-rua-org-src');
                  avatar.dataset.ruaStatus = 'processed'; // Mark as reverted
              } else if (lastValueOfAutoReplaceAll && Object.keys(newValues).length < 5) {
                  // Subcase 2b: This is a pristine avatar we haven't touched.
                  // Only act if auto-replace is on.
                  const dataUrl = await getUniqueRandomAvatarForUser(
                    userName,
                    avatarStyleList,
                    24,
                    reservedSources
                  );
                  if (dataUrl) newValues[userName] = dataUrl;
              }
          }
      }

      if (Object.keys(newValues).length > 0) {
          await saveAvatars(newValues);
      }
    } finally {
      scanAvatarsLocked = false;
      // If another scan was requested while we were running, do it now
      if (scanAvatarsPending) {
        scanAvatarsPending = false;
        scanAvatarsCore();
      }
    }
  };

  var scanAvatars = throttle(scanAvatarsCore, 300);

  /**
   * ========== [ Main Entry Point ] ============
   */
  async function main() {
    await runOnce("main", async () => {
      await initSettings(() => ({
        id: "replace-ugly-avatars",
        title: i2("settings.title"),
        footer: `<p>${i2("settings.information")}</p><p><a href="https://github.com/utags/replace-ugly-avatars/issues" target="_blank">${i2("settings.report")}</a></p><p>Made with ❤️ by <a href="https://www.pipecraft.net/" target="_blank">Pipecraft</a></p>`,
        settingsTable: getSettingsTable(),
        availableLocales: getAvailableLocales(),
        async onValueChange() {
          await onSettingsChange()
        },
      }));
      const avatarManager = new AvatarManager();
      registerMenuCommand('🖼️ 头像管理器', () => avatarManager.show(), 'm');
    });

    lastValueOfEnableCurrentSite = getSettingsValue("enableCurrentSite_"+host2);
    lastValueOfAutoReplaceAll = getSettingsValue("autoReplaceAll"+suffix);
    if (!getSettingsValue("enableCurrentSite_"+host2)) return;

    updateAvatarStyleList();
    if (avatarStyleList.length > 0) {
      preloadAllEnabledStyles(avatarStyleList).then(() => console.log("Avatar preload done."));
    }

    runWhenHeadExists(() => {
      let styleContent = content_default;
      if (host2.includes("discord")) styleContent = content_discord_style;
      else if (host2.includes("telegram")) styleContent = content_telegram_style;
      addStyle(styleContent + content_ui_dark + content_random_picker_style);
    });

    addEventListener(doc, "mouseover", (event) => {
        const target = event.target;
        if (!target) return;
        if ($(".rua_menu:not(.hide)") || $(".rua_random_picker:not(.hide)")) return;

        let avatarEl = null;
        if (is_discord) {
            avatarEl = target.closest('img[class*="avatar"], foreignObject[mask*="url(#"] > div > img');
        } else if (is_telegram) {
            if (isTelegramSymbolMenuElement(target)) return;
            avatarEl = target.closest('.Avatar,.avatar,.avatar-like,[class*="avatar" i][data-peer-id]');
            if (avatarEl && isTelegramSymbolMenuElement(avatarEl)) return;
        } else { // Generic for v2ex, linux.do
            avatarEl = target.closest('img.avatar, img[data-rua-user-name]');
        }
	        if (
	          avatarEl &&
	          !avatarEl.closest('#avatar-manager-modal') &&
	          !avatarEl.closest('#rua-avatar-manager-host') &&
	          (!is_discord || getTargetUserName(avatarEl))
	        ) {
          addChangeButton(avatarEl);
        }
    });

    addEventListener(doc, "keydown", (event) => {
      if (event.key === "Escape") {
        hideMenu();
      }
    });

    addEventListener(doc, "visibilitychange", () => {
      if (!doc.hidden) scanAvatars();
    });

    await initStorage({
      avatarValueChangeListener() {
        scanAvatars();
        updateMenuItemsVisibility();
      },
    });

    if ($$("img, .Avatar, .avatar").length > 0) scanAvatars();

    const observer = new MutationObserver(() => scanAvatars());
    observer.observe(doc.body || doc.documentElement, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['src', 'class', 'data-peer-id', 'aria-label', 'data-list-item-id']
    });

    if (host2.includes("discord") || host2.includes("telegram")) {
      const scrollArea = $('[class*="scroller-"]') || window;
      addEventListener(
        scrollArea,
        "scroll",
        () => {
          hideButtons(true);
          hideMenu();
        },
        true
      );
    }
  }

  const is_discord = host2.includes("discord");
  const is_telegram = host2.includes("telegram");

  runWhenHeadExists(async () => {
    if (doc.documentElement.dataset.replaceUglyAvatars === void 0) {
      doc.documentElement.dataset.replaceUglyAvatars = host2;
      runWhenDomReady(main);
    }
  });
})();
