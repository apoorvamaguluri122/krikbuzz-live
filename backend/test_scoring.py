from app.services.simulator import calculate_prediction_points

test_cases = [
    ("0-5", "0-5", 10),
    ("6-10", "6-10", 10),
    ("11+", "11+", 10),
    ("0-5", "6-10", 3),
    ("6-10", "11+", 3),
    ("0-5", "11+", 0),
    ("11+", "0-5", 0),
]

print("\nPREDICTION SCORING TEST\n")

for predicted, actual, expected in test_cases:
    result = calculate_prediction_points(predicted, actual)

    status = "PASS" if result == expected else "FAIL"

    print(
        f"{status}: Predicted {predicted}, "
        f"Actual {actual}, "
        f"Expected {expected}, "
        f"Received {result}"
    )

print("\nScoring tests completed.")