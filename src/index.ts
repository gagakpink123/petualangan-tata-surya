import * as xb from 'xrblocks';
import { KidAudioSystem } from './audio/KidAudioSystem';
import { SolarSystemScene } from './scene/SolarSystemScene';
import { HudController } from './ui/HudController';

async function bootstrap(): Promise<void> {
  const options = new xb.Options();
  options.setAppTitle('Petualangan Tata Surya 3D');
  options.setAppDescription(
    'Permainan edukasi Tata Surya & Galaksi 3D bergaya claymation ramah balita.'
  );
  // Keep desktop/mobile toddlers in the pure 3D Solar System instead of the Simulator room overlay.
  options.enableSimulator = false;
  options.xrButton.enabled = false;
  options.reticles.enabled = true;
  options.antialias = true;

  const scene = new SolarSystemScene();
  const audio = new KidAudioSystem();

  xb.add(scene);
  await xb.init(options);

  const hudRoot = document.getElementById('app-hud');
  if (hudRoot) {
    new HudController(hudRoot, scene, audio);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  void bootstrap();
});
