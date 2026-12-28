//! CPU inference for the single, frozen BookGenreLMHead.
//! Hidden layers are 384 → 128 (LayerNorm and ReLU) → 64 (ReLU).
//! The model is already trained, so dropout is disabled.
const INPUT: usize = 384;
const OUTPUT: usize = 10;
const PARAMETERS: usize = INPUT * 128 + 3 * 128 + 128 * 64 + 64 + 64 * OUTPUT + OUTPUT;

// Keep the float32 reduction order of the single-row CPU reference. In
// particular, the last two outputs use a wider accumulator and a scalar tail.
// A mathematically equivalent f64 sum shifts some four-decimal API scores.
fn dot(x: &[f32], w: &[f32], tail: bool) -> f32 {
    let mut lanes = [0.0_f32; 8];
    let last = x.len() - if tail { 4 } else { 0 };
    let width = if tail { 8 } else { 4 };
    for i in 0..4 {
        lanes[0] += x[i] * w[i];
    }
    for i in 4..last {
        lanes[(i - 4) % width] += x[i] * w[i];
    }
    if tail {
        for i in 0..4 {
            lanes[i] += lanes[i + 4];
        }
    }
    let mut value = (lanes[0] + lanes[2]) + (lanes[1] + lanes[3]);
    for i in last..x.len() {
        value += x[i] * w[i];
    }
    value
}

fn linear<const I: usize, const O: usize>(x: &[f32; I], parameters: &mut &[f32]) -> [f32; O] {
    let (weights, tail) = parameters.split_at(I * O);
    let (bias, rest) = tail.split_at(O);
    *parameters = rest;
    std::array::from_fn(|i| dot(x, &weights[i * I..(i + 1) * I], i >= (O / 8) * 8) + bias[i])
}

// Welford moments over eight columns, then merge the columns left to right.
// All 128 inputs contribute to the population variance.
fn moments(hidden: &[f32; 128]) -> (f32, f32) {
    let mut means = [0.0_f32; 8];
    let mut sums = [0.0_f32; 8];
    for (row, chunk) in hidden.chunks_exact(8).enumerate() {
        let scale = 1.0 / (row + 1) as f32;
        for i in 0..8 {
            let change = chunk[i] - means[i];
            means[i] = change.mul_add(scale, means[i]);
            sums[i] = change.mul_add(chunk[i] - means[i], sums[i]);
        }
    }
    let (mut mean, mut sum) = (0.0_f32, 0.0_f32);
    for i in 0..8 {
        let weight = 1.0 / (i + 1) as f32;
        let change = means[i] - mean;
        mean = change.mul_add(weight, mean);
        sum += (change * change * weight).mul_add((16 * i) as f32, sums[i]);
    }
    (mean, (sum / 128.0 + 1e-5).sqrt().recip())
}

fn softmax(mut scores: [f32; OUTPUT]) -> [f32; OUTPUT] {
    let peak = scores.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    for score in &mut scores {
        *score = (*score - peak).exp();
    }
    let a = scores[0] + scores[8] + scores[4];
    let b = scores[1] + scores[9] + scores[5];
    let c = scores[2] + scores[6];
    let d = scores[3] + scores[7];
    let scale = ((a + c) + (b + d)).recip();
    scores.map(|p| p * scale)
}

fn classify(x: &[f32; INPUT], mut params: &[f32]) -> [f32; OUTPUT] {
    let mut hidden: [f32; 128] = linear(x, &mut params);
    let (gain, tail) = params.split_at(hidden.len());
    let (offset, mut tail) = tail.split_at(hidden.len());
    let (mean, inv_std) = moments(&hidden);
    for (i, value) in hidden.iter_mut().enumerate() {
        let norm = (*value - mean) * inv_std;
        *value = norm.mul_add(gain[i], offset[i]).max(0.0);
    }
    let second: [f32; 64] = linear(&hidden, &mut tail);
    softmax(linear(&second.map(|v| v.max(0.0)), &mut tail))
}

/// # Safety
/// The caller supplies three aligned, non-overlapping arrays of f32, alive
/// for the call. Only the output may be written. Lengths are in elements.
#[no_mangle]
pub unsafe extern "C" fn book_genres(
    input: *const f32,
    input_len: usize,
    model: *const f32,
    model_len: usize,
    output: *mut f32,
    output_len: usize,
) -> i32 {
    if input_len != INPUT
        || model_len != PARAMETERS
        || output_len != OUTPUT
        || input.is_null()
        || model.is_null()
        || output.is_null()
    {
        return 1;
    }
    // SAFETY: the caller guarantees the buffer layout and lifetime above.
    let x = unsafe { &*input.cast::<[f32; INPUT]>() };
    let params = unsafe { std::slice::from_raw_parts(model, PARAMETERS) };
    if !x.iter().all(|v| v.is_finite()) {
        return 2;
    }
    let scores = classify(x, params);
    if !scores.iter().all(|v| v.is_finite()) {
        return 2;
    }
    unsafe {
        output.cast::<[f32; OUTPUT]>().write(scores);
    }
    0
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn zero_weights_give_uniform_probabilities() {
        let weights = vec![0.0; PARAMETERS];
        let scores = classify(&[1.0; INPUT], &weights);
        assert!(scores.iter().all(|p| (*p - 0.1).abs() < 1e-6));
    }
    #[test]
    fn output_bias_is_stable_even_for_large_logits() {
        let mut weights = vec![0.0; PARAMETERS];
        weights[PARAMETERS - 1] = 1000.0;
        assert_eq!(classify(&[0.0; INPUT], &weights)[OUTPUT - 1], 1.0);
    }
}
