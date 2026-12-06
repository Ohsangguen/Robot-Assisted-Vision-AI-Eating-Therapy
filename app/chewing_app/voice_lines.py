"""
Spoken lines.  key -> sentence.  A recorded file chewing_app/voice/<key>.wav is played when it exists (a real person's voice);
without the file the sentence is read by the Windows voice (Heami) as before.
Keys: the four guidance states (more, slow, ok, great) and the names of the user-screen situations that carry a sentence.
Record them with tests/record_voice.py.  The wording here is a first draft: change it before recording.
"""
LINES = {
    'great': '아주 잘했어요',
    'ok': '이제 삼켜도 돼요',
    'slow': '천천히 씹어요',
    'more': '조금 더 씹어요',
    '더 씹어요': '조금 더 씹고 삼켜요',
    '아직이에요': '아직이에요. 다 씹고 먹어요',
    '천천히': '천천히 먹어요',
    '꼭꼭': '꼭꼭 씹어요',
    '입 다물고': '입 다물고 씹어요',
    '한 입 먹어요': '한 입 먹어요',
    '조금 남았어요': '조금만 더요',
    '물 한 모금': '물 한 모금 마셔요',
    '식사 시작': '맛있게 먹어요',
    '식사 끝': '잘 먹었어요',
    '우물쭈물': '꼭꼭 씹어 볼까요',
    '졸림': '일어나요. 밥 먹어요',
}
CUE_REPEAT_S = 8.0          # the same situation is not spoken again sooner than this
