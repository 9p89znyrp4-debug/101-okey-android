# Test and contribute / Test ve katkı

Please use a separate test device or emulator. Check the APK against SHA256SUMS. In offline mode, try a run and pair sort, drag a tile into a gap, discard, pause and resume. Rotate the screen and verify the same tiles return. Report differences in Issues with the version, device, Android version, settings, steps and expected result. Remove personal data from screenshots.

Test cihazında veya emülatörde seri ve çift dizmeyi dene. Bir taşı boşluğa taşı, taş at, oyunu duraklat ve devam et. Ekranı döndürünce taşlarını kontrol et. Beklenmeyen davranışları sürüm, cihaz, Android sürümü, ayarlar ve tekrar adımlarıyla Issues bölümünde bildir. Ekran görüntülerinden kişisel bilgileri kaldır.

For rule changes, describe the table variant and include a failing test before the fix. Run the README checks. Never commit credentials, signing files or Firebase client configuration. Monday CI runs check for regressions. Maintainers can review failed runs, reproduce new reports and publish a patch after the checks pass.
