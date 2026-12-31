browser.action.onClicked.addListener(tab => {
  const url = browser.runtime.getURL("popup.html") + "?tab=" + tab.id;
  return browser.tabs.create({ url });
});
