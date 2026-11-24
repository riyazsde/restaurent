import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Floor1 from "./Floor1";
import Generate from "./Generate";

const mockCreateFloor = jest.fn();
const mockUpdateFloor = jest.fn();

jest.mock("../../hooks/queries/useFloorPlan", () => ({
    useFloorById: () => ({ data: null }),
    useCreateFloor: () => ({ mutateAsync: mockCreateFloor }),
    useUpdateFloor: () => ({ mutateAsync: mockUpdateFloor })
}));

jest.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key, options) => {
            const labels = {
                "floorPlan.floorLength": "Floor Length (ft)",
                "floorPlan.floorWidth": "Floor Width (ft)",
                "floorPlan.generateLayout": "Generate Layout",
                "floorPlan.positiveDimensions": "Enter a length and width greater than zero."
            };
            if (key === "floorPlan.floorDimensionsPreview" && options) {
                return `Floor dimensions: ${options.length} ft × ${options.width} ft`;
            }
            if (key === "floorPlan.floorAreaPreview" && options) {
                return `Area: ${options.area} sq ft`;
            }
            return labels[key] || (typeof options === "string" ? options : key);
        }
    })
}));

jest.mock("react-toastify", () => ({
    toast: { success: jest.fn(), error: jest.fn() }
}));

const renderFloorDimensionsFlow = () =>
    render(
        <MemoryRouter
            initialEntries={["/dashboard/floorplan/edit/floor1"]}
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
            <Routes>
                <Route path="/dashboard/floorplan/edit/floor1" element={<Floor1 />} />
                <Route path="/dashboard/floorplan/edit/floor1/generate" element={<Generate />} />
            </Routes>
        </MemoryRouter>
    );

describe("Floor1 draft dimensions", () => {
    beforeEach(() => {
        mockCreateFloor.mockClear();
        mockUpdateFloor.mockClear();
    });

    it("updates the dimensions preview immediately and defers persistence beyond Generate", () => {
        renderFloorDimensionsFlow();

        fireEvent.change(screen.getByLabelText("Floor Length (ft)"), { target: { value: "240" } });
        fireEvent.change(screen.getByLabelText("Floor Width (ft)"), { target: { value: "120" } });

        expect(screen.getByText("Floor dimensions: 240 ft × 120 ft")).toBeInTheDocument();
        expect(screen.getByText("Area: 28800.00 sq ft")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Generate Layout" }));

        expect(screen.getByText("Floor dimensions: 240 ft × 120 ft")).toBeInTheDocument();
        expect(screen.getByText("Area: 28800.00 sq ft")).toBeInTheDocument();
        expect(mockCreateFloor).not.toHaveBeenCalled();
        expect(mockUpdateFloor).not.toHaveBeenCalled();
    });

    it("shows a dimension error and prevents Generate for non-positive dimensions", () => {
        renderFloorDimensionsFlow();

        fireEvent.change(screen.getByLabelText("Floor Length (ft)"), { target: { value: "0" } });

        expect(screen.getByRole("alert")).toHaveTextContent(
            "Enter a length and width greater than zero."
        );
        expect(screen.getByRole("button", { name: "Generate Layout" })).toBeDisabled();
    });
});
