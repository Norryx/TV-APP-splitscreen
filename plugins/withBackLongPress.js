// Back never reaches useTVEventHandler, so MainActivity reports a long press itself.
// Short Back keeps the default behaviour.
const { withMainActivity } = require('expo/config-plugins');

const IMPORTS = [
  'android.view.KeyEvent',
  'com.facebook.react.ReactApplication',
  'com.facebook.react.bridge.Arguments',
];

const METHODS = `
  override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
    if (keyCode == KeyEvent.KEYCODE_BACK) {
      event.startTracking()
      return true
    }
    return super.onKeyDown(keyCode, event)
  }

  override fun onKeyLongPress(keyCode: Int, event: KeyEvent): Boolean {
    if (keyCode == KeyEvent.KEYCODE_BACK) {
      val params = Arguments.createMap().apply {
        putString("eventType", "longBack")
        putInt("eventKeyAction", KeyEvent.ACTION_UP)
      }
      (application as ReactApplication).reactHost?.currentReactContext
          ?.emitDeviceEvent("onHWKeyEvent", params)
      return true
    }
    return super.onKeyLongPress(keyCode, event)
  }
`;

function addBackLongPress(source) {
  if (source.includes('"longBack"')) {
    return source;
  }
  const classStart = 'class MainActivity : ReactActivity() {';
  if (!source.includes(classStart)) {
    throw new Error('withBackLongPress: MainActivity class declaration not found');
  }
  const imports = IMPORTS.filter((name) => !source.includes(`import ${name}\n`))
    .map((name) => `import ${name}\n`)
    .join('');
  return source
    .replace(/^(package .+\n)/m, `$1\n${imports}`)
    .replace(classStart, `${classStart}${METHODS}`);
}

module.exports = function withBackLongPress(config) {
  return withMainActivity(config, (mod) => {
    mod.modResults.contents = addBackLongPress(mod.modResults.contents);
    return mod;
  });
};
module.exports.addBackLongPress = addBackLongPress;
