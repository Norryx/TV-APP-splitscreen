const { addBackLongPress } = require('../plugins/withBackLongPress');

const SOURCE = `package com.example

import android.os.Bundle

class MainActivity : ReactActivity() {
}
`;

describe('withBackLongPress', () => {
  it('přidá obsluhu dlouhého Zpět právě jednou', () => {
    const once = addBackLongPress(SOURCE);
    expect(once).toContain('import android.view.KeyEvent');
    expect(once).toContain('override fun onKeyLongPress');
    expect(addBackLongPress(once)).toBe(once);
  });

  it('selže, když MainActivity vypadá jinak', () => {
    expect(() => addBackLongPress('package com.example\n')).toThrow('MainActivity');
  });
});
