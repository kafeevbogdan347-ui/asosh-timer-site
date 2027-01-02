#!/usr/bin/env python3
import importlib.util,json,subprocess,tempfile,zipfile,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('build_direct_downloads',Path(__file__).with_name('build-direct-downloads.py'))
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class TestVersions(unittest.TestCase):
    def test_parser(self):
        self.assertEqual(mod.parse_embedded_version(b'{"version":"v17.32"}'),'v17.32')
        for bad in (b'bad',b'[]',b'{"version":"17.32<script>"}',b'{"version":12}',b'x'*4097): self.assertIsNone(mod.parse_embedded_version(bad))
    def test_apk(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'demo.apk'
            with zipfile.ZipFile(path,'w') as archive: archive.writestr('assets/public/version.json','{"version":"v17.32"}')
            self.assertEqual(mod.read_embedded_version(path),'v17.32')
            self.assertIsNone(mod.read_embedded_version(Path(tmp)/'missing.apk'))
            path=Path(tmp)/'unknown.exe';path.write_text('{"version":"v17.32"}');self.assertIsNone(mod.read_embedded_version(path))
    def test_deb(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/'package';(root/'DEBIAN').mkdir(parents=True)
            (root/'DEBIAN/control').write_text('Package: asosh-test-fixture\nVersion: 1.0\nArchitecture: all\nMaintainer: Test <test@example.invalid>\nDescription: Non-executable synthetic fixture\n')
            version=root/'opt/ASOSH Timer/resources/app-dist/version.json';version.parent.mkdir(parents=True);version.write_text('{"version":"v17.31"}')
            pkg=Path(tmp)/'demo.deb';subprocess.run(['dpkg-deb','--build',str(root),str(pkg)],check=True,capture_output=True)
            self.assertEqual(mod.read_embedded_version(pkg),'v17.31')
if __name__=='__main__':unittest.main()
